#!/bin/sh

set -e

BASE_URL="http://localhost:3000"
DATA=""

api() {
  method="$1"; shift
  url="$1"; shift
  DATA="$(curl -s -X "$method" "$BASE_URL$url" "$@")"
  echo "$DATA" | jq .
}

debug() {
  echo "$@" >&2
}

debug "index"
api GET /

debug "create order"
api POST /orders \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Order",
    "description": "This is a test.",
    "location": "Test Location"
  }'
ORDER_ID=$(echo "$DATA" | jq -r '.id')

debug "get the order (with no related items)"
api GET "/orders/$ORDER_ID"

debug "upload file to order"
api POST "/orders/$ORDER_ID/documents" \
  -H "Content-Type: multipart/form-data" \
  -F "file=@spec/openapi.json"

debug "create examination"
api POST "/orders/$ORDER_ID/examinations"
EXAMINATION_ID=$(echo "$DATA" | jq -r '.id')

debug "get the order (with related items)"
api GET "/orders/$ORDER_ID"

