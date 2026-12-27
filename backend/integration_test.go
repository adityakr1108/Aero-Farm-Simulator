package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"
)

type localTransport struct{ address string }

func (t localTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	copy := req.Clone(req.Context())
	copy.URL.Scheme = "http"
	copy.URL.Host = t.address
	copy.Host = t.address
	return http.DefaultTransport.RoundTrip(copy)
}

func TestAccountAndFarmLifecycle(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("Node.js 24 is needed for the local SQLite fixture.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	fixture := exec.CommandContext(ctx, node, "testdata/d1-fixture.mjs")
	output, err := fixture.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	fixture.Stderr = os.Stderr
	if err := fixture.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { cancel(); _ = fixture.Wait() }()
	scanner := bufio.NewScanner(output)
	if !scanner.Scan() {
		t.Fatal("SQLite fixture did not start.")
	}
	a := &app{
		cf:       cloudflare{"test", "test", "test", &http.Client{Timeout: 5 * time.Second, Transport: localTransport{"127.0.0.1:" + scanner.Text()}}},
		emailKey: "test", emailFrom: "test@example.test",
	}
	server := httptest.NewServer(a.routes())
	defer server.Close()
	a.origin = server.URL

	newBrowser := func() *http.Client {
		jar, _ := cookiejar.New(nil)
		return &http.Client{Jar: jar, Timeout: 5 * time.Second, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}
	}

	request := func(browser *http.Client, method, path string, payload any, status int, out any) {
		t.Helper()
		var body io.Reader
		if payload != nil {
			body = bytes.NewBufferString(mustJSON(payload))
		}
		req, err := http.NewRequestWithContext(ctx, method, server.URL+path, body)
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Origin", server.URL)
		req.Header.Set("Content-Type", "application/json")
		response, err := browser.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		if response.StatusCode != status {
			data, _ := io.ReadAll(response.Body)
			t.Fatalf("%s %s: got %d want %d: %s", method, path, response.StatusCode, status, data)
		}
		if out != nil {
			if err = json.NewDecoder(response.Body).Decode(out); err != nil {
				t.Fatal(err)
			}
		}
	}
	mailToken := func() string {
		var rows []struct{ Token string }
		if err := a.cf.query(ctx, &rows, "SELECT token FROM test_mail ORDER BY id DESC LIMIT 1"); err != nil || len(rows) != 1 {
			t.Fatalf("Email missing: %v", err)
		}
		return rows[0].Token
	}
	otpBrowser := newBrowser()
	signupCode := map[string]string{"email": "otp@example.test", "name": "Code Grower", "intent": "signup"}
	request(otpBrowser, "POST", "/api/auth/email-code/request", signupCode, 200, nil)
	code := map[string]string{"code": mailToken()}
	request(newBrowser(), "POST", "/api/auth/email-code/verify", code, 401, nil)
	var created struct{ User user }
	request(otpBrowser, "POST", "/api/auth/email-code/verify", code, 200, &created)
	request(otpBrowser, "POST", "/api/auth/email-code/verify", code, 401, nil)
	otpLogin := newBrowser()
	request(otpLogin, "POST", "/api/auth/email-code/request",
		map[string]string{"email": "otp@example.test", "intent": "login"}, 200, nil)
	var returning struct{ User user }
	request(otpLogin, "POST", "/api/auth/email-code/verify", map[string]string{"code": mailToken()}, 200, &returning)
	if created.User.ID == "" || created.User.ID != returning.User.ID {
		t.Fatal("Email sign-in did not restore the same account.")
	}
	limited := newBrowser()
	request(limited, "POST", "/api/auth/email-code/request",
		map[string]string{"email": "otp@example.test", "intent": "login"}, 200, nil)
	validCode := mailToken()
	wrongCode := "000000"
	if validCode == wrongCode {
		wrongCode = "000001"
	}
	for range 5 {
		request(limited, "POST", "/api/auth/email-code/verify", map[string]string{"code": wrongCode}, 401, nil)
	}
	request(limited, "POST", "/api/auth/email-code/verify", map[string]string{"code": validCode}, 401, nil)
	login := func(email string) *http.Client {
		browser := newBrowser()
		input := map[string]string{"email": email, "name": "A grower", "password": "test-password"}
		request(browser, "POST", "/api/auth/sign-up", input, 200, nil)
		delete(input, "name")
		request(browser, "POST", "/api/auth/sign-in", input, 403, nil)
		request(browser, "GET", "/api/auth/verify?token="+mailToken(), nil, 303, nil)
		request(browser, "POST", "/api/auth/sign-in", input, 200, nil)
		return browser
	}

	one := login("one@example.test")
	two := login("two@example.test")
	request(newBrowser(), "GET", "/api/runs", nil, 401, nil)

	summary := map[string]any{"crop_key": "lettuce", "crop_name": "Lettuce", "scenario_name": "Local trial"}
	state := map[string]any{"growth_stage": "Seedling"}
	for _, key := range summaryNumbers {
		summary[key] = 1
	}
	for _, key := range stateNumbers {
		state[key] = 1
	}
	var run struct{ ID string }
	request(one, "POST", "/api/runs", map[string]any{"summary": summary, "states": []any{state}}, 201, &run)
	var loaded struct {
		Run    map[string]any
		States []map[string]any
	}
	request(one, "GET", "/api/runs/"+run.ID, nil, 200, &loaded)
	if loaded.Run["scenario_name"] != "Local trial" || len(loaded.States) != 1 {
		t.Fatalf("Run did not round-trip: %#v", loaded)
	}
	request(two, "GET", "/api/runs/"+run.ID, nil, 404, nil)
	request(two, "DELETE", "/api/runs/"+run.ID, nil, 404, nil)

	request(one, "POST", "/api/farm", map[string]string{"crop_key": "lettuce"}, 201, nil)
	request(one, "POST", "/api/farm", map[string]string{"crop_key": "lettuce"}, 409, nil)
	var farm struct {
		Crop  cropRow
		Tasks []task
	}
	request(one, "GET", "/api/farm", nil, 200, &farm)
	if len(farm.Tasks) != 1 {
		t.Fatal("No tasks were created.")
	}
	path := "/api/farm/tasks/" + farm.Tasks[0].ID
	request(two, "PATCH", path, map[string]bool{"is_completed": true}, 404, nil)
	request(one, "PATCH", path, map[string]bool{"is_completed": true}, 200, nil)
	request(one, "GET", "/api/farm", nil, 200, &farm)
	if !farm.Tasks[0].Complete {
		t.Fatal("Task update was lost.")
	}
	request(one, "POST", "/api/farm/"+farm.Crop.ID+"/harvest", nil, 200, nil)
	request(one, "POST", "/api/advice", map[string]string{"crop_key": "lettuce"}, 200, nil)
	var scan struct{ Diagnosis string }
	request(one, "POST", "/api/scan", map[string]string{
		"mime_type": "image/jpeg", "image_base64": "/9j/",
	}, 200, &scan)
	if !strings.Contains(scan.Diagnosis, "Yellow or pale leaves") || !strings.Contains(scan.Diagnosis, "solution pH and EC") {
		t.Fatalf("Unexpected scanner response: %q", scan.Diagnosis)
	}
	request(one, "DELETE", "/api/runs/"+run.ID, nil, 200, nil)

	request(one, "POST", "/api/auth/request-reset", map[string]string{"email": "one@example.test"}, 200, nil)
	reset := map[string]string{"token": mailToken(), "password": "changed-password"}
	request(newBrowser(), "POST", "/api/auth/reset", reset, 200, nil)
	request(one, "GET", "/api/runs", nil, 401, nil)
	request(newBrowser(), "POST", "/api/auth/reset", reset, 400, nil)
}
