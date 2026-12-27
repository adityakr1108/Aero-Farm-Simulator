package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"time"
)

type app struct {
	cf                     cloudflare
	origin, proxySecret    string
	emailFrom, emailKey    string
	googleID, googleSecret string
	secure                 bool
}

func main() {
	origin, err := url.Parse(os.Getenv("PUBLIC_ORIGIN"))
	if err != nil || origin.Host == "" || (origin.Scheme != "https" && origin.Scheme != "http") || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" || origin.User != nil {
		log.Fatal("Set PUBLIC_ORIGIN to the exact website origin without a trailing slash.")
	}
	a := &app{
		cf:     cloudflare{os.Getenv("CLOUDFLARE_ACCOUNT_ID"), os.Getenv("CLOUDFLARE_D1_ID"), os.Getenv("CLOUDFLARE_API_TOKEN"), &http.Client{Timeout: 48 * time.Second}},
		origin: origin.String(), proxySecret: os.Getenv("API_PROXY_SECRET"), secure: origin.Scheme == "https",
		emailFrom: os.Getenv("AUTH_EMAIL_FROM"), emailKey: os.Getenv("RESEND_API_KEY"),
		googleID: os.Getenv("GOOGLE_CLIENT_ID"), googleSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
	}
	if a.cf.account == "" || a.cf.database == "" || a.cf.token == "" {
		log.Fatal("Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_ID and CLOUDFLARE_API_TOKEN.")
	}
	if os.Getenv("AEROFARM_PRODUCTION") == "true" && (len(a.proxySecret) < 32 || !a.secure) {
		log.Fatal("Production requires HTTPS and an API_PROXY_SECRET of at least 32 characters.")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "3001"
	}
	server := &http.Server{Addr: ":" + port, Handler: a.routes(), ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout: 20 * time.Second, WriteTimeout: 110 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32 << 10}
	ready, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	err = a.cf.query(ready, nil, "SELECT id FROM users LIMIT 1")
	cancel()
	if err != nil {
		log.Fatal("D1 readiness check failed: ", err)
	}
	go a.cleanExpired()
	log.Fatal(server.ListenAndServe())
}

type endpoint func(http.ResponseWriter, *http.Request) error
type apiError struct {
	status  int
	message string
}

func (e apiError) Error() string { return e.message }
func badRequest() error          { return apiError{400, "Invalid request."} }

func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Print("Response write failed: ", err)
	}
}

func wholeJSON(w http.ResponseWriter, r *http.Request, out any, max int64) error {
	r.Body = http.MaxBytesReader(w, r.Body, max)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(out); err != nil {
		var limit *http.MaxBytesError
		if errors.As(err, &limit) {
			return apiError{413, "Request is too large."}
		}
		return badRequest()
	}
	if decoder.Decode(new(any)) != io.EOF {
		return badRequest()
	}
	return nil
}

func serve(fn endpoint) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := fn(w, r); err != nil {
			var known apiError
			if !errors.As(err, &known) {
				log.Printf("%s %s: %v", r.Method, r.Pattern, err)
				known = apiError{502, "AeroFarm could not complete this request. Try again shortly."}
			}
			reply(w, known.status, map[string]string{"error": known.message})
		}
	}
}

func (a *app) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, 200, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		reply(w, 200, map[string]bool{"emailEnabled": a.emailEnabled(), "googleEnabled": a.googleEnabled()})
	})
	a.authRoutes(mux)
	a.farmRoutes(mux)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/health" {
			w.Header().Set("Cache-Control", "private, no-store")
			if a.proxySecret != "" && subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Aerofarm-Proxy")), []byte(a.proxySecret)) != 1 {
				reply(w, 403, map[string]string{"error": "Use the AeroFarm website to access the API."})
				return
			}
			if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Header.Get("Origin") != a.origin {
				reply(w, 403, map[string]string{"error": "Request origin is not allowed."})
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}

func (a *app) useQuota(r *http.Request, scope string, max int) error {
	return a.useQuotaBucket(r, scope, time.Now().Unix()/900, max)
}

func (a *app) useQuotaBucket(r *http.Request, scope string, bucket int64, max int) error {
	var rows []struct{ Count int }
	if err := a.cf.query(r.Context(), &rows, `INSERT INTO quotas(scope,bucket,count) VALUES(?,?,1)
  ON CONFLICT(scope,bucket) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count`,
		scope, decimal(bucket), strconv.Itoa(max)); err != nil {
		return err
	}
	if len(rows) == 0 {
		return apiError{429, "Too many requests. Please try again later."}
	}
	return nil
}

func (a *app) cleanExpired() {
	ticker := time.NewTicker(6 * time.Hour)
	defer ticker.Stop()
	for {
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		now := time.Now()
		if err := a.cf.query(ctx, nil, "DELETE FROM sessions WHERE expires <= CAST(? AS INTEGER)", decimal(now.Unix())); err != nil {
			log.Print("Session cleanup failed: ", err)
		}
		if err := a.cf.query(ctx, nil, "DELETE FROM email_codes WHERE expires <= CAST(? AS INTEGER)", decimal(now.Unix())); err != nil {
			log.Print("Email code cleanup failed: ", err)
		}
		if err := a.cf.query(ctx, nil, "DELETE FROM quotas WHERE bucket < CAST(? AS INTEGER)", decimal(now.Add(-48*time.Hour).Unix()/900)); err != nil {
			log.Print("Quota cleanup failed: ", err)
		}
		cancel()
		<-ticker.C
	}
}

func (a *app) clientIP(r *http.Request) string {
	if a.proxySecret == "" {
		return "local"
	}
	return r.Header.Get("X-Aerofarm-Client-IP")
}

func secret() string {
	var raw [32]byte
	rand.Read(raw[:])
	return base64.RawURLEncoding.EncodeToString(raw[:])
}

func digest(s string) string {
	hash := sha256.Sum256([]byte(s))
	return hex.EncodeToString(hash[:])
}

func nowISO() string         { return iso(time.Now()) }
func iso(t time.Time) string { return t.UTC().Format("2006-01-02T15:04:05.000Z") }
func decimal(n int64) string { return strconv.FormatInt(n, 10) }
func mustJSON(value any) string {
	result, err := json.Marshal(value)
	if err != nil {
		panic(fmt.Errorf("encode internal data: %w", err))
	}
	return string(result)
}
