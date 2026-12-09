import { ObjectId } from "mongodb";
import { HttpError } from "./http-error.js";

export function parseObjectId(value, label) {
  const candidate = typeof value === "string"
    ? value.trim()
    : value && typeof value === "object" && typeof value.$oid === "string"
      ? value.$oid
      : "";

  if (!/^[a-f\d]{24}$/i.test(candidate) || !ObjectId.isValid(candidate)) {
    throw new HttpError(400, `${label} must be a valid ID.`);
  }

  return new ObjectId(candidate);
}

export function parseOrThrow(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw result.error;
  }
  return result.data;
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
