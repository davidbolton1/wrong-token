package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"github.com/go-jose/go-jose/v4"
	josejwt "github.com/go-jose/go-jose/v4/jwt"
	"github.com/golang-jwt/jwt/v5"
)

// Go maps have no order, so spell it out to match the other scripts.
var kinds = []string{"right", "right, in a list", "wrong", "missing", "null", "empty string", "empty list"}

func main() {
	var data struct {
		Iss, Aud, Pem string
		Tokens        map[string]string
	}
	raw, err := os.ReadFile("../tokens.json")
	must(err)
	must(json.Unmarshal(raw, &data))
	key, err := jwt.ParseRSAPublicKeyFromPEM([]byte(data.Pem))
	must(err)

	report := func(name string, check func(string) error) {
		var gotIn []string
		for _, kind := range kinds {
			if check(data.Tokens[kind]) == nil {
				gotIn = append(gotIn, kind)
			}
		}
		fmt.Printf("%-28s%s\n", name, strings.Join(gotIn, " | "))
	}

	report("golang-jwt", func(token string) error {
		_, err := jwt.Parse(token, func(*jwt.Token) (any, error) { return key, nil },
			jwt.WithValidMethods([]string{"RS256"}), jwt.WithIssuer(data.Iss), jwt.WithAudience(data.Aud))
		return err
	})
	report("go-jose", func(token string) error {
		parsed, err := josejwt.ParseSigned(token, []jose.SignatureAlgorithm{jose.RS256})
		if err != nil {
			return err
		}
		var claims josejwt.Claims
		if err := parsed.Claims(key, &claims); err != nil {
			return err
		}
		return claims.Validate(josejwt.Expected{Issuer: data.Iss, AnyAudience: []string{data.Aud}})
	})
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}
