import json
import warnings
from pathlib import Path

warnings.simplefilter("ignore")
import jwt as pyjwt
from authlib.jose import JsonWebToken
from jose import jwt as python_jose
from joserfc import jwt as joserfc
from joserfc.jwk import RSAKey
from jwcrypto import jwk, jwt as jwcrypto

data = json.loads((Path(__file__).parent.parent / "tokens.json").read_text())
iss, aud, pem = data["iss"], data["aud"], data["pem"]
RS256 = ["RS256"]


def with_authlib(token, **extra):
    options = {"iss": {"value": iss}, "aud": {"value": aud, **extra}}
    JsonWebToken(RS256).decode(token, pem, claims_options=options).validate()


def with_joserfc(token, **extra):
    claims = joserfc.decode(token, RSAKey.import_key(pem), algorithms=RS256).claims
    joserfc.JWTClaimsRegistry(iss={"value": iss}, aud={"value": aud, **extra}).validate(claims)


def with_python_jose(token, **options):
    python_jose.decode(token, pem, algorithms=RS256, issuer=iss, audience=aud, options=options)


libraries = {
    "PyJWT": lambda t: pyjwt.decode(t, pem, algorithms=RS256, issuer=iss, audience=aud),
    "jwcrypto": lambda t: jwcrypto.JWT(
        jwt=t, key=jwk.JWK.from_pem(pem.encode()), algs=RS256, check_claims={"iss": iss, "aud": aud}
    ),
    "python-jose": with_python_jose,
    "python-jose + require_aud": lambda t: with_python_jose(t, require_aud=True),
    "Authlib": with_authlib,
    "Authlib + essential": lambda t: with_authlib(t, essential=True),
    "joserfc": with_joserfc,
    "joserfc + essential": lambda t: with_joserfc(t, essential=True),
}

for name, check in libraries.items():
    got_in = []
    for kind, token in data["tokens"].items():
        try:
            check(token)
            got_in.append(kind)
        except Exception:
            pass
    print(f"{name:28}{' | '.join(got_in)}")
