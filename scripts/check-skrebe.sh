#!/usr/bin/env bash
set -euo pipefail

APP_NAME="skrebe"
DOMAIN="papia.studio"
ALIAS_DOMAIN="skrebe.app"
EXPECTED_IPV4="66.241.124.113"
EXPECTED_IPV6="2a09:8280:1::d7:6831:0"
HEALTH_URL="https://${DOMAIN}/api/health"

passed=0
failed=0
warnings=0

pass()  { echo "  [PASS] $1"; passed=$((passed + 1)); }
fail()  { echo "  [FAIL] $1"; failed=$((failed + 1)); }
warn()  { echo "  [WARN] $1"; warnings=$((warnings + 1)); }
header() { echo ""; echo "--- $1 ---"; }

# --- Pre-flight ---

if ! command -v fly &>/dev/null; then
  echo "Error: flyctl is not installed. Install from https://fly.io/docs/flyctl/install/"
  exit 1
fi

echo "Checking deployment status for ${DOMAIN} + ${ALIAS_DOMAIN} (Fly app: ${APP_NAME})"

# --- App Status ---

header "App Status"
app_output=$(fly status -a "$APP_NAME" 2>&1) || true

if echo "$app_output" | grep -q "started"; then
  machine_info=$(echo "$app_output" | grep "started" | head -1)
  pass "Machine is running: ${machine_info}"
else
  fail "No running machine found"
fi

if echo "$app_output" | grep -q "1 passing"; then
  pass "Health check passing"
elif echo "$app_output" | grep -q "passing"; then
  pass "Health checks passing"
else
  fail "Health check not passing"
fi

# --- TLS Certificates ---

header "TLS Certificates"
certs_output=$(fly certs list -a "$APP_NAME" 2>&1) || true

if echo "$certs_output" | grep -q "$DOMAIN"; then
  pass "Certificate exists for ${DOMAIN}"
else
  fail "No certificate for ${DOMAIN}"
fi

if echo "$certs_output" | grep -q "www.${DOMAIN}"; then
  pass "Certificate exists for www.${DOMAIN}"
else
  warn "No certificate for www.${DOMAIN}"
fi

if echo "$certs_output" | grep -q "$ALIAS_DOMAIN"; then
  pass "Certificate exists for ${ALIAS_DOMAIN}"
else
  warn "No certificate for ${ALIAS_DOMAIN} (redirect domain)"
fi

# --- Fly IPs ---

header "Fly IPs"
ips_output=$(fly ips list -a "$APP_NAME" 2>&1) || true

current_v4=$(echo "$ips_output" | grep "v4" | awk '{print $2}' || true)
current_v6=$(echo "$ips_output" | grep "v6" | awk '{print $2}' || true)

if [[ "$current_v4" == "$EXPECTED_IPV4" ]]; then
  pass "IPv4 matches DNS: ${current_v4}"
else
  if [[ -n "$current_v4" ]]; then
    fail "IPv4 changed! DNS has ${EXPECTED_IPV4} but Fly has ${current_v4} — update Namecheap A record"
  else
    fail "No IPv4 address found"
  fi
fi

if [[ -n "$current_v6" ]]; then
  if [[ "$current_v6" == "$EXPECTED_IPV6" ]]; then
    pass "IPv6 matches DNS: ${current_v6}"
  else
    fail "IPv6 changed! DNS has ${EXPECTED_IPV6} but Fly has ${current_v6} — update Namecheap AAAA record"
  fi
else
  warn "No IPv6 address found"
fi

# --- Secrets ---

header "Secrets"
secrets_output=$(fly secrets list -a "$APP_NAME" 2>&1) || true

if echo "$secrets_output" | grep -q "GOOGLE_GENERATIVE_AI_API_KEY"; then
  pass "GOOGLE_GENERATIVE_AI_API_KEY is set"
else
  fail "GOOGLE_GENERATIVE_AI_API_KEY is NOT set"
fi

if echo "$secrets_output" | grep -q "CLERK_SECRET_KEY"; then
  pass "CLERK_SECRET_KEY is set"
else
  fail "CLERK_SECRET_KEY is NOT set"
fi

# --- DNS Resolution ---

header "DNS Resolution"
if command -v dig &>/dev/null; then
  resolved_v4=$(dig +short A "$DOMAIN" 2>/dev/null | head -1)
  resolved_v6=$(dig +short AAAA "$DOMAIN" 2>/dev/null | head -1)

  if [[ "$resolved_v4" == "$EXPECTED_IPV4" ]]; then
    pass "A record resolves correctly: ${resolved_v4}"
  elif [[ -n "$resolved_v4" ]]; then
    fail "A record resolves to ${resolved_v4}, expected ${EXPECTED_IPV4}"
  else
    fail "A record not found for ${DOMAIN}"
  fi

  if [[ -n "$resolved_v6" ]]; then
    pass "AAAA record resolves: ${resolved_v6}"
  else
    warn "AAAA record not found (IPv6 may not resolve from this network)"
  fi
else
  warn "dig not installed — skipping DNS resolution checks"
fi

# --- skrebe.app Redirect ---

header "skrebe.app Redirect"
if command -v dig &>/dev/null; then
  alias_v4=$(dig +short A "$ALIAS_DOMAIN" 2>/dev/null | head -1)
  if [[ "$alias_v4" == "$EXPECTED_IPV4" ]]; then
    pass "${ALIAS_DOMAIN} A record resolves correctly: ${alias_v4}"
  elif [[ -n "$alias_v4" ]]; then
    fail "${ALIAS_DOMAIN} A record resolves to ${alias_v4}, expected ${EXPECTED_IPV4}"
  else
    warn "${ALIAS_DOMAIN} A record not found (DNS not configured yet)"
  fi
fi

redirect_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "https://${ALIAS_DOMAIN}/" 2>/dev/null) || redirect_code="000"
if [[ "$redirect_code" == "301" ]]; then
  redirect_location=$(curl -s -o /dev/null -w "%{redirect_url}" --max-time 10 "https://${ALIAS_DOMAIN}/" 2>/dev/null) || redirect_location=""
  if echo "$redirect_location" | grep -q "$DOMAIN"; then
    pass "${ALIAS_DOMAIN} → 301 redirect to ${DOMAIN}"
  else
    fail "${ALIAS_DOMAIN} → 301 but redirects to ${redirect_location}, expected ${DOMAIN}"
  fi
elif [[ "$redirect_code" == "000" ]]; then
  warn "${ALIAS_DOMAIN} → connection failed (DNS not propagated or certs not ready)"
else
  fail "${ALIAS_DOMAIN} → HTTP ${redirect_code}, expected 301"
fi

# --- Health Endpoint ---

header "Health Endpoint"
http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$HEALTH_URL" 2>/dev/null) || http_code="000"
health_body=$(curl -s --max-time 10 "$HEALTH_URL" 2>/dev/null) || health_body=""

if [[ "$http_code" == "200" ]] && echo "$health_body" | grep -q '"ok"'; then
  pass "${HEALTH_URL} → 200 ${health_body}"
elif [[ "$http_code" == "200" ]]; then
  warn "${HEALTH_URL} → 200 but unexpected body: ${health_body}"
elif [[ "$http_code" == "000" ]]; then
  fail "${HEALTH_URL} → connection failed (DNS not propagated or app down)"
else
  fail "${HEALTH_URL} → HTTP ${http_code}"
fi

# --- Summary ---

echo ""
echo "========================================="
echo "  PASS: ${passed}  |  FAIL: ${failed}  |  WARN: ${warnings}"
echo "========================================="

if [[ "$failed" -gt 0 ]]; then
  exit 1
fi
