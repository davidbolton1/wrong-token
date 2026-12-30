use jsonwebtoken::{decode, Algorithm, DecodingKey, Validation};
use serde_json::Value;

const KINDS: [&str; 7] = ["right", "right, in a list", "wrong", "missing", "null", "empty string", "empty list"];

fn main() {
    let raw = std::fs::read_to_string("../tokens.json").expect("run make-tokens.mjs first");
    let data: Value = serde_json::from_str(&raw).unwrap();
    let text = |name: &str| data[name].as_str().unwrap();
    let key = DecodingKey::from_rsa_pem(text("pem").as_bytes()).unwrap();

    let mut check = Validation::new(Algorithm::RS256);
    check.set_issuer(&[text("iss")]);
    check.set_audience(&[text("aud")]);
    report("jsonwebtoken (Rust)", &data, &key, &check);

    check.set_required_spec_claims(&["exp", "iss", "aud"]);
    report("  + required_spec_claims", &data, &key, &check);
}

fn report(name: &str, data: &Value, key: &DecodingKey, check: &Validation) {
    let got_in: Vec<&str> = KINDS
        .into_iter()
        .filter(|kind| decode::<Value>(data["tokens"][kind].as_str().unwrap(), key, check).is_ok())
        .collect();
    println!("{name:28}{}", got_in.join(" | "));
}
