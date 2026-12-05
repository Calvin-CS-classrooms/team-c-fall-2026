// Sends an error from the business logic layer: an AppError's status and
// message (and field, when it has one), or a generic 500 for anything else.
// Unexpected errors are logged (code, status, message only) so the cause can
// be found from the server's output.

function sendError(res, err, fallbackMessage) {
  if (err?.name === "AppError" && err.status) {
    return res.status(err.status).json(err.field ? { error: err.message, field: err.field } : { error: err.message });
  }
  console.error(`${fallbackMessage} Cause:`, { code: err?.code, status: err?.status, message: err?.message });
  return res.status(500).json({ error: fallbackMessage });
}

module.exports = { sendError };
