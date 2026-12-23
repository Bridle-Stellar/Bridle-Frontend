"""Relay router for Bridle - handles contract-to-contract relay requests."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse

router = APIRouter(prefix="/relay", tags=["relay"])

# The expected contract ID that this relay is configured for.
# This should be set via environment variable or configuration.
EXPECTED_CONTRACT_ID: str = ""

# Metric counter for refused requests due to mismatching contract ID.
# In a real implementation, this would be integrated with a metrics library.
_refused_count: int = 0


def set_expected_contract_id(contract_id: str) -> None:
    """Set the expected contract ID for this relay instance."""
    global EXPECTED_CONTRACT_ID
    EXPECTED_CONTRACT_ID = contract_id


def increment_refused_metric() -> None:
    """Increment the metric for refused requests due to mismatching contract ID."""
    global _refused_count
    _refused_count += 1


@router.post("/")
async def relay_request(request: Request) -> JSONResponse:
    """
    Handle relay requests.

    Validates that the contract ID in the request matches the expected
    contract ID for this relay instance. Requests with a mismatching
    contract ID are refused before any RPC call is made.

    Returns:
        JSONResponse with status and error code if contract ID mismatches.
    """
    global _refused_count

    # Parse the request body
    body = await request.json()

    # Extract contract ID from the request
    request_contract_id = body.get("contract_id", "")

    # Check if contract ID matches the expected ID
    if request_contract_id != EXPECTED_CONTRACT_ID:
        # Increment the refusal metric
        increment_refused_metric()

        # Return error response before any RPC call
        return JSONResponse(
            content={
                "status": "error",
                "error_code": "CONTRACT_ID_MISMATCH",
                "message": f"Request refused: contract ID '{request_contract_id}' does not match expected relay contract ID '{EXPECTED_CONTRACT_ID}'",
            },
            status_code=403,
        )

    # Contract ID matches - proceed with normal relay processing
    # (RPC calls would happen here in a full implementation)
    return JSONResponse(
        content={"status": "ok", "message": "Request accepted, proceeding with relay"},
        status_code=200,
    )


@router.get("/status")
async def relay_status() -> JSONResponse:
    """Return the current status of the relay including metrics."""
    return JSONResponse(
        content={
            "status": "healthy",
            "expected_contract_id": EXPECTED_CONTRACT_ID,
            "refused_count": _refused_count,
        },
        status_code=200,
    )