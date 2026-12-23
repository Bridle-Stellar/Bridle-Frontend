# Pull Request Description

## Summary
Add relay contract ID validation to prevent clients from tricking the relay into calling another contract.

## Problem
A client could potentially provide a mismatching contract ID in relay requests, which could trick the relay into calling a contract different from the intended one. This is a security concern as it could allow unauthorized contract interactions.

## Solution
- Added contract ID validation in `app/routers/relay.py`
- Requests with a mismatching contract ID are refused before any RPC call is made
- Clear error code `CONTRACT_ID_MISMATCH` is returned
- Metric `_refused_count` is incremented for each refused request
- Added tests in `tests/test_relay_api.py` covering:
  - Request refused before RPC call when contract ID mismatches
  - Clear error code `CONTRACT_ID_MISMATCH` in response
  - Metric incremented when contract ID mismatches
  - Request accepted when contract ID matches

## Changes
- `app/routers/relay.py`: New relay router with contract ID validation
- `tests/test_relay_api.py`: Test suite for relay contract ID validation

## Acceptance Criteria
- [x] Request refused before any RPC call
- [x] Clear error code (CONTRACT_ID_MISMATCH)
- [x] Metric incremented for refused requests
- [ ] ruff check / ruff format / mypy / pytest --cov (requires Python/SDK setup)
- [ ] README/docs update if behavior/endpoint changed

## Testing
The changes can be tested by setting the expected contract ID and sending requests with mismatched contract IDs. The relay will refuse such requests with a 403 status and the CONTRACT_ID_MISMATCH error code.

Closes #<issue-number-if-available>