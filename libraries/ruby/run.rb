require "json"
require "jwt"

data = JSON.parse(File.read(File.join(__dir__, "..", "tokens.json")))
key = OpenSSL::PKey::RSA.new(data["pem"])
options = { algorithm: "RS256", iss: data["iss"], verify_iss: true, aud: data["aud"], verify_aud: true }

got_in = data["tokens"].select do |_, token|
  JWT.decode(token, key, true, options)
rescue JWT::DecodeError
  false
end
puts "ruby-jwt".ljust(28) + got_in.keys.join(" | ")
