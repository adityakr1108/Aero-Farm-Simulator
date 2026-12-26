package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
)

const cloudflareBase = "https://api.cloudflare.com/client/v4/accounts/"

type cloudflare struct {
	account, database, token string
	client                   *http.Client
}

type providerError struct {
	status int
	codes  []int
}

func (e providerError) Error() string {
	return fmt.Sprintf("Cloudflare HTTP %d codes %v", e.status, e.codes)
}

func (c cloudflare) call(ctx context.Context, path string, input any, result any) error {
	data, err := json.Marshal(input)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, cloudflareBase+c.account+path, bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	var envelope struct {
		Success bool
		Errors  []struct{ Code int }
		Result  json.RawMessage
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 20<<20)).Decode(&envelope); err != nil {
		return providerError{status: res.StatusCode}
	}
	if !envelope.Success || res.StatusCode >= 300 {
		codes := make([]int, 0, len(envelope.Errors))
		for _, detail := range envelope.Errors {
			codes = append(codes, detail.Code)
		}
		return providerError{status: res.StatusCode, codes: codes}
	}
	return json.Unmarshal(envelope.Result, result)
}

func (c cloudflare) query(ctx context.Context, out any, statement string, params ...string) error {
	var replies []struct {
		Success bool
		Results json.RawMessage
	}
	if params == nil {
		params = []string{}
	}
	if err := c.call(ctx, "/d1/database/"+c.database+"/query", map[string]any{"sql": statement, "params": params}, &replies); err != nil {
		return err
	}
	if len(replies) != 1 || !replies[0].Success {
		return errors.New("D1 query did not succeed")
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(replies[0].Results, out)
}

func (c cloudflare) ai(ctx context.Context, model string, input map[string]any) (string, error) {
	var raw json.RawMessage
	var result struct {
		Response    json.RawMessage
		Description string
		Answer      string
		Caption     string
	}
	if err := c.call(ctx, "/ai/run/"+model, input, &raw); err != nil {
		var upstream providerError
		if errors.As(err, &upstream) && upstream.status == 429 {
			return "", apiError{429, "Workers AI is busy. Try again shortly."}
		}
		return "", err
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return "", fmt.Errorf("invalid Workers AI response for %s: %w", model, err)
	}
	var answer string
	if len(result.Response) > 0 && (result.Response[0] == '{' || result.Response[0] == '[') {
		answer = string(result.Response)
	} else {
		_ = json.Unmarshal(result.Response, &answer)
	}
	answer = strings.TrimSpace(answer)
	if answer == "" {
		answer = strings.TrimSpace(result.Description)
	}
	if answer == "" {
		answer = strings.TrimSpace(result.Answer)
	}
	if answer == "" {
		answer = strings.TrimSpace(result.Caption)
	}
	if answer == "" {
		var fields map[string]json.RawMessage
		_ = json.Unmarshal(raw, &fields)
		keys := make([]string, 0, len(fields))
		for key := range fields {
			keys = append(keys, key)
		}
		slices.Sort(keys)
		return "", fmt.Errorf("empty Workers AI response for %s (fields %v)", model, keys)
	}
	return answer, nil
}
