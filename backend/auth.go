package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"net/mail"
	"net/url"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

const sessionCookie = "aerofarm_session"

type user struct {
	ID    string `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
}

func (a *app) emailEnabled() bool  { return a.emailFrom != "" && a.emailKey != "" }
func (a *app) googleEnabled() bool { return a.googleID != "" && a.googleSecret != "" }

func (a *app) cookie(w http.ResponseWriter, name, value, path string, age int) {
	http.SetCookie(w, &http.Cookie{Name: name, Value: value, Path: path, MaxAge: age, Secure: a.secure, HttpOnly: true, SameSite: http.SameSiteLaxMode})
}

func (a *app) currentUser(r *http.Request) (user, error) {
	token, err := r.Cookie(sessionCookie)
	if err != nil || len(token.Value) != 43 {
		return user{}, nil
	}
	var users []user
	err = a.cf.query(r.Context(), &users, `SELECT u.id,u.email,u.name FROM sessions s JOIN users u ON u.id=s.user_id
  WHERE s.token_hash=? AND s.expires>CAST(? AS INTEGER) AND s.version=u.session_version AND u.verified=1`,
		digest(token.Value), decimal(time.Now().Unix()))
	if err != nil || len(users) == 0 {
		return user{}, err
	}
	return users[0], nil
}

func (a *app) startSession(w http.ResponseWriter, r *http.Request, id string, version int64) error {
	token := secret()
	expiration := int64((7 * 24 * time.Hour) / time.Second)
	if err := a.cf.query(r.Context(), nil, "INSERT INTO sessions(token_hash,user_id,expires,version) VALUES(?,?,?,?)",
		digest(token), id, decimal(time.Now().Unix()+expiration), decimal(version)); err != nil {
		return err
	}
	a.cookie(w, sessionCookie, token, "/", int(expiration))
	return nil
}

func (a *app) authRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/auth/session", serve(a.session))
	m.HandleFunc("POST /api/auth/sign-up", serve(a.signUp))
	m.HandleFunc("POST /api/auth/sign-in", serve(a.signIn))
	m.HandleFunc("POST /api/auth/sign-out", serve(a.signOut))
	m.HandleFunc("POST /api/auth/email-code/request", serve(a.requestCode))
	m.HandleFunc("POST /api/auth/email-code/verify", serve(a.verifyCode))
	m.HandleFunc("GET /api/auth/verify", serve(a.verify))
	m.HandleFunc("POST /api/auth/request-reset", serve(a.requestReset))
	m.HandleFunc("POST /api/auth/reset", serve(a.reset))
	m.HandleFunc("GET /api/auth/google", serve(a.googleStart))
	m.HandleFunc("GET /api/auth/callback/google", serve(a.googleCallback))
}

func (a *app) session(w http.ResponseWriter, r *http.Request) error {
	u, err := a.currentUser(r)
	if err != nil {
		return err
	}
	result := map[string]any{"user": nil}
	if u.ID != "" {
		result["user"] = u
	}
	reply(w, 200, result)
	return nil
}

func (a *app) checkEmailQuota(r *http.Request, email string, limit int) error {
	if !a.emailEnabled() {
		return apiError{503, "Email sign-in is unavailable."}
	}
	if err := a.useQuota(r, "auth:ip:"+digest(a.clientIP(r)), 35); err != nil {
		return err
	}
	return a.useQuota(r, "auth:email:"+digest(email), limit)
}

func validEmail(value string) string {
	trimmed := strings.ToLower(strings.TrimSpace(value))
	if len(trimmed) > 254 {
		return ""
	}
	parsed, err := mail.ParseAddress(trimmed)
	if err != nil || parsed.Address != trimmed {
		return ""
	}
	return trimmed
}

func (a *app) sendEmail(ctx context.Context, to, subject, message string) error {
	payload := mustJSON(map[string]any{"from": a.emailFrom, "to": []string{to}, "subject": subject, "text": subject + "\n\n" + message})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.resend.com/emails", bytes.NewBufferString(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+a.emailKey)
	req.Header.Set("Content-Type", "application/json")
	res, err := a.cf.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		return errors.New("email delivery failed")
	}
	return nil
}

func (a *app) signUp(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Email, Name, Password string }
	if err := wholeJSON(w, r, &body, 8192); err != nil {
		return err
	}
	body.Email = validEmail(body.Email)
	body.Name = strings.TrimSpace(body.Name)
	if body.Email == "" || len(body.Name) < 1 || len(body.Name) > 120 || len(body.Password) < 8 || len(body.Password) > 72 {
		return badRequest()
	}
	if err := a.checkEmailQuota(r, body.Email, 8); err != nil {
		return err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(body.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	token := secret()
	var rows []user
	if err = a.cf.query(r.Context(), &rows, `INSERT INTO users(id,email,name,password,verification_hash,verification_expires)
 VALUES(?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id`,
		secret(), body.Email, body.Name, string(hash), digest(token), decimal(time.Now().Add(24*time.Hour).Unix())); err != nil {
		return err
	}
	if len(rows) > 0 {
		if err = a.sendEmail(r.Context(), body.Email, "Verify your AeroFarm account", a.origin+"/api/auth/verify?token="+token); err != nil {
			// Only remove this unverified row if it still has the token from this request.
			_ = a.cf.query(r.Context(), nil, "DELETE FROM users WHERE id=? AND verified=0 AND verification_hash=?", rows[0].ID, digest(token))
			return err
		}
	}
	reply(w, 200, map[string]bool{"ok": true})
	return nil
}

func (a *app) verify(w http.ResponseWriter, r *http.Request) error {
	token := r.URL.Query().Get("token")
	if len(token) != 43 {
		return badRequest()
	}
	var rows []user
	if err := a.cf.query(r.Context(), &rows, `UPDATE users SET verified=1,verification_hash=NULL,verification_expires=NULL
  WHERE verification_hash=? AND verification_expires>CAST(? AS INTEGER) RETURNING id`, digest(token), decimal(time.Now().Unix())); err != nil {
		return err
	}
	path := "/auth?verified=1"
	if len(rows) == 0 {
		path = "/auth?error=verification"
	}
	http.Redirect(w, r, a.origin+path, http.StatusSeeOther)
	return nil
}

func (a *app) signIn(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Email, Password string }
	if err := wholeJSON(w, r, &body, 8192); err != nil {
		return err
	}
	body.Email = validEmail(body.Email)
	if body.Email == "" || len(body.Password) > 72 {
		return badRequest()
	}
	if err := a.checkEmailQuota(r, body.Email, 12); err != nil {
		return err
	}
	var rows []struct {
		user
		Password string
		Verified int
		Version  int64 `json:"session_version"`
	}
	if err := a.cf.query(r.Context(), &rows, "SELECT id,email,name,password,verified,session_version FROM users WHERE email=? AND password IS NOT NULL", body.Email); err != nil {
		return err
	}
	// Compare a valid hash even for missing users to reduce timing differences.
	fallback := []byte("$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy")
	if len(rows) > 0 {
		fallback = []byte(rows[0].Password)
	}
	if bcrypt.CompareHashAndPassword(fallback, []byte(body.Password)) != nil || len(rows) == 0 {
		return apiError{401, "Email or password is incorrect."}
	}
	if rows[0].Verified != 1 {
		return apiError{403, "Verify your email before signing in."}
	}
	if err := a.startSession(w, r, rows[0].ID, rows[0].Version); err != nil {
		return err
	}
	reply(w, 200, map[string]any{"user": rows[0].user})
	return nil
}

func (a *app) signOut(w http.ResponseWriter, r *http.Request) error {
	if token, err := r.Cookie(sessionCookie); err == nil && len(token.Value) == 43 {
		if err := a.cf.query(r.Context(), nil, "DELETE FROM sessions WHERE token_hash=?", digest(token.Value)); err != nil {
			return err
		}
	}
	a.cookie(w, sessionCookie, "", "/", -1)
	reply(w, 200, map[string]bool{"ok": true})
	return nil
}

func (a *app) requestReset(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Email string }
	if err := wholeJSON(w, r, &body, 8192); err != nil {
		return err
	}
	email := validEmail(body.Email)
	if email == "" {
		return badRequest()
	}
	if err := a.checkEmailQuota(r, email, 6); err != nil {
		return err
	}
	token := secret()
	var rows []user
	if err := a.cf.query(r.Context(), &rows, `UPDATE users SET reset_hash=?,reset_expires=?
  WHERE email=? AND password IS NOT NULL RETURNING id`, digest(token), decimal(time.Now().Add(30*time.Minute).Unix()), email); err != nil {
		return err
	}
	if len(rows) > 0 {
		if err := a.sendEmail(r.Context(), email, "Reset your AeroFarm password", a.origin+"/reset-password?token="+token); err != nil {
			return err
		}
	}
	reply(w, 200, map[string]bool{"ok": true})
	return nil
}

func (a *app) reset(w http.ResponseWriter, r *http.Request) error {
	var body struct{ Token, Password string }
	if err := wholeJSON(w, r, &body, 8192); err != nil {
		return err
	}
	if !a.emailEnabled() || len(body.Token) != 43 || len(body.Password) < 8 || len(body.Password) > 72 {
		return badRequest()
	}
	if err := a.useQuota(r, "reset:"+digest(a.clientIP(r)), 12); err != nil {
		return err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(body.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	var rows []user
	if err = a.cf.query(r.Context(), &rows, `UPDATE users SET password=?,verified=1,reset_hash=NULL,reset_expires=NULL,
  verification_hash=NULL,verification_expires=NULL,session_version=session_version+1
  WHERE reset_hash=? AND reset_expires>CAST(? AS INTEGER) RETURNING id`,
		string(hash), digest(body.Token), decimal(time.Now().Unix())); err != nil {
		return err
	}
	if len(rows) == 0 {
		return apiError{400, "This reset link is invalid or expired."}
	}
	a.cookie(w, sessionCookie, "", "/", -1)
	reply(w, 200, map[string]bool{"ok": true})
	return nil
}

func (a *app) googleConfig() *oauth2.Config {
	return &oauth2.Config{ClientID: a.googleID, ClientSecret: a.googleSecret, Endpoint: google.Endpoint,
		RedirectURL: a.origin + "/api/auth/callback/google", Scopes: []string{"openid", "email", "profile"}}
}

func (a *app) googleStart(w http.ResponseWriter, r *http.Request) error {
	if !a.googleEnabled() {
		return apiError{503, "Google sign-in is unavailable."}
	}
	if err := a.useQuota(r, "oauth:"+digest(a.clientIP(r)), 20); err != nil {
		return err
	}
	state, verifier := secret(), oauth2.GenerateVerifier()
	path := "/api/auth/callback/google"
	a.cookie(w, "aerofarm_oauth", state+"."+verifier, path, 600)
	http.Redirect(w, r, a.googleConfig().AuthCodeURL(state, oauth2.S256ChallengeOption(verifier)), http.StatusSeeOther)
	return nil
}

func (a *app) googleCallback(w http.ResponseWriter, r *http.Request) error {
	if !a.googleEnabled() {
		return apiError{503, "Google sign-in is unavailable."}
	}
	cookie, err := r.Cookie("aerofarm_oauth")
	a.cookie(w, "aerofarm_oauth", "", "/api/auth/callback/google", -1)
	fail := func() error { http.Redirect(w, r, a.origin+"/auth?error=google", http.StatusSeeOther); return nil }
	if err != nil {
		return fail()
	}
	state, verifier, ok := strings.Cut(cookie.Value, ".")
	q := r.URL.Query()
	if !ok || len(state) != 43 || subtle.ConstantTimeCompare([]byte(q.Get("state")), []byte(state)) != 1 || q.Get("code") == "" {
		return fail()
	}
	cfg := a.googleConfig()
	ctx := context.WithValue(r.Context(), oauth2.HTTPClient, a.cf.client)
	token, err := cfg.Exchange(ctx, q.Get("code"), oauth2.VerifierOption(verifier))
	if err != nil {
		return fail()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://openidconnect.googleapis.com/v1/userinfo", nil)
	if err != nil {
		return err
	}
	token.SetAuthHeader(req)
	res, err := a.cf.client.Do(req)
	if err != nil {
		return fail()
	}
	defer res.Body.Close()
	var profile struct {
		Sub, Email, Name string
		Verified         bool `json:"email_verified"`
	}
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&profile) != nil || !profile.Verified || profile.Sub == "" || validEmail(profile.Email) == "" {
		return fail()
	}
	var rows []struct {
		user
		Version int64 `json:"session_version"`
	}
	// Google subjects are stable. Do not link an existing password account by email alone.
	if err = a.cf.query(ctx, &rows, `INSERT INTO users(id,email,name,google_subject,verified) VALUES(?,?,?,?,1)
  ON CONFLICT DO NOTHING RETURNING id,email,name,session_version`, secret(), validEmail(profile.Email), strings.TrimSpace(profile.Name), profile.Sub); err != nil {
		return err
	}
	if len(rows) == 0 {
		if err = a.cf.query(ctx, &rows, "SELECT id,email,name,session_version FROM users WHERE google_subject=? AND verified=1", profile.Sub); err != nil {
			return err
		}
		// Google is authoritative for Gmail addresses. Link only verified passwordless accounts.
		if len(rows) == 0 && strings.HasSuffix(validEmail(profile.Email), "@gmail.com") {
			if err = a.cf.query(ctx, &rows, `UPDATE OR IGNORE users SET google_subject=?
				WHERE email=? AND verified=1 AND password IS NULL AND google_subject IS NULL
				RETURNING id,email,name,session_version`, profile.Sub, validEmail(profile.Email)); err != nil {
				return err
			}
		}
		if len(rows) == 0 {
			http.Redirect(w, r, a.origin+"/auth?error="+url.QueryEscape("existing-email"), http.StatusSeeOther)
			return nil
		}
	}
	if err = a.startSession(w, r, rows[0].ID, rows[0].Version); err != nil {
		return err
	}
	http.Redirect(w, r, a.origin+"/dashboard", http.StatusSeeOther)
	return nil
}
