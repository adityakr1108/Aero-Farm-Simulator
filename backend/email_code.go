package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"
)

const codeCookie = "aerofarm_email_code"
const codePath = "/api/auth/email-code"
const codeLifetime = 10 * time.Minute

func codeMAC(challenge, code string) string {
	mac := hmac.New(sha256.New, []byte(challenge))
	mac.Write([]byte(code))
	return hex.EncodeToString(mac.Sum(nil))
}

func (a *app) requestCode(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Email, Name, Intent string }
	if err := wholeJSON(w, r, &body, 4096); err != nil {
		return err
	}
	email, name := validEmail(body.Email), strings.TrimSpace(body.Name)
	if email == "" || (body.Intent != "login" && body.Intent != "signup") ||
		(body.Intent == "signup" && (name == "" || len(name) > 120)) {
		return badRequest()
	}
	if !a.emailEnabled() {
		return apiError{503, "Email codes are currently unavailable."}
	}
	if err := a.useQuota(r, "code:send:ip:"+digest(a.clientIP(r)), 15); err != nil {
		return err
	}
	if err := a.useQuota(r, "code:send:email:"+digest(email), 3); err != nil {
		return err
	}
	number, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return err
	}
	code, challenge := fmt.Sprintf("%06d", number.Int64()), secret()
	id := digest(challenge)
	ctx := r.Context()
	if err = a.cf.query(ctx, nil, "INSERT INTO email_codes(challenge_hash,email,name,intent,code_mac,expires) VALUES(?,?,?,?,?,?)",
		id, email, name, body.Intent, codeMAC(challenge, code), decimal(time.Now().Add(codeLifetime).Unix())); err != nil {
		return err
	}
	message := fmt.Sprintf("Enter this code in the same browser to continue to AeroFarm.\n\n%s\n\nThe code expires in 10 minutes. If you didn’t request it, you can ignore this email.", code)
	if err = a.sendEmail(ctx, email, "Your AeroFarm sign-in code", message); err != nil {
		_ = a.cf.query(ctx, nil, "DELETE FROM email_codes WHERE challenge_hash=?", id)
		return err
	}
	if old, err := r.Cookie(codeCookie); err == nil && len(old.Value) == 43 {
		_ = a.cf.query(ctx, nil, "DELETE FROM email_codes WHERE challenge_hash=?", digest(old.Value))
	}
	a.cookie(w, codeCookie, challenge, codePath, int(codeLifetime.Seconds()))
	reply(w, 200, map[string]bool{"ok": true})
	return nil
}

func (a *app) verifyCode(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Code string }
	if err := wholeJSON(w, r, &body, 512); err != nil {
		return err
	}
	if len(body.Code) != 6 || strings.Trim(body.Code, "0123456789") != "" {
		return apiError{400, "Enter the six-digit code."}
	}
	if !a.emailEnabled() {
		return apiError{503, "Email codes are currently unavailable."}
	}
	invalid := apiError{401, "That code is incorrect or expired. Check it or request a new code."}
	cookie, err := r.Cookie(codeCookie)
	if err != nil || len(cookie.Value) != 43 {
		return invalid
	}
	if err := a.useQuota(r, "code:verify:ip:"+digest(a.clientIP(r)), 40); err != nil {
		return err
	}
	ctx := r.Context()
	var codes []struct {
		Email, Name, Intent string
		Consumed            int
	}
	err = a.cf.query(ctx, &codes, `UPDATE email_codes SET attempts=attempts+1, consumed=(code_mac=?)
		WHERE challenge_hash=? AND expires>CAST(? AS INTEGER) AND attempts<5 AND consumed=0
		RETURNING email,name,intent,consumed`, codeMAC(cookie.Value, body.Code), digest(cookie.Value), decimal(time.Now().Unix()))
	if err != nil {
		return err
	}
	if len(codes) == 0 || codes[0].Consumed != 1 {
		return invalid
	}
	a.cookie(w, codeCookie, "", codePath, -1)
	verified := codes[0]
	if verified.Intent == "signup" {
		// A pending password registration did not prove ownership of this address.
		if err = a.cf.query(ctx, nil, `INSERT INTO users(id,email,name,verified) VALUES(?,?,?,1)
			ON CONFLICT(email) DO UPDATE SET name=excluded.name, verified=1, password=NULL,
				verification_hash=NULL, verification_expires=NULL, reset_hash=NULL, reset_expires=NULL
			WHERE users.verified=0 AND users.google_subject IS NULL`, secret(), verified.Email, verified.Name); err != nil {
			return err
		}
	}
	var accounts []struct {
		user
		Version int64 `json:"session_version"`
	}
	if err = a.cf.query(ctx, &accounts, "SELECT id,email,name,session_version FROM users WHERE email=? AND verified=1", verified.Email); err != nil {
		return err
	}
	if len(accounts) == 0 {
		return apiError{404, "No verified account uses this email. Create an account first."}
	}
	account := accounts[0]
	if err = a.startSession(w, r, account.ID, account.Version); err != nil {
		return err
	}
	reply(w, 200, map[string]any{"user": account.user})
	return nil
}
