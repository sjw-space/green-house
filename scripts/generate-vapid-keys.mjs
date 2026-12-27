#!/usr/bin/env node
// Prints a new VAPID key pair for Web Push (docs/features/notification-plan.md).
// Keep the private key in the backend Secret only and back it up: losing it means every
// device has to subscribe again.
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const jwk = privateKey.export({ format: "jwk" });
const raw = publicKey.export({ format: "der", type: "spki" }).subarray(-65);

console.log(`PUSH_VAPID_PUBLIC_KEY=${raw.toString("base64url")}`);
console.log(`PUSH_VAPID_PRIVATE_KEY=${jwk.d}`);
console.log("PUSH_VAPID_SUBJECT=mailto:<운영자 연락 주소>");
