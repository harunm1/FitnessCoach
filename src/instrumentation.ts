// Next.js server hook (#221, D51): every server error writes one JSON line with its route and digest to the function log.
// The digest is also shown as "Error id" on the error screens, so a user report can be matched to the log without personal data.
import type { Instrumentation } from "next";
import { requestErrorLog } from "@/lib/errors/requestErrorLog";

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  console.error(JSON.stringify(requestErrorLog(error, request, context)));
};
