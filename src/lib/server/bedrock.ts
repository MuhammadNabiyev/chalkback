import "server-only";

import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message,
} from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { SYSTEM_PROMPT, type ModelCaller } from "../extraction";

/**
 * Amazon Nova Lite through the Bedrock Converse API: image + text in, JSON text out.
 *
 * `BEDROCK_REGION` and `BEDROCK_MODEL_ID` are set by the Amplify `bedrock`
 * integration on a deployment; locally the defaults apply and the AWS profile
 * on the developer's machine provides credentials. `us.amazon.nova-lite-v1:0`
 * is the cross-region inference profile (the bare model id is not on demand).
 */
export const DEFAULT_MODEL_ID = "us.amazon.nova-lite-v1:0";

let client: BedrockRuntimeClient | undefined;

function runtime(): BedrockRuntimeClient {
  if (!client) {
    client = new BedrockRuntimeClient({
      region: process.env.BEDROCK_REGION || "us-east-1",
      credentials: fromNodeProviderChain(),
      maxAttempts: 2,
    });
  }
  return client;
}

export function modelId(): string {
  return process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || DEFAULT_MODEL_ID;
}

export const callBedrock: ModelCaller = async (request) => {
  const first: ContentBlock[] = [];
  if (request.image) {
    first.push({ image: { format: request.image.format, source: { bytes: request.image.bytes } } });
  }
  const body = request.worksheetText
    ? `${request.instruction}\n\nWorksheet text:\n"""\n${request.worksheetText}\n"""`
    : request.instruction;
  first.push({ text: body });

  const messages: Message[] = [{ role: "user", content: first }];
  for (const turn of request.history) {
    messages.push({ role: turn.role, content: [{ text: turn.text }] });
  }

  const response = await runtime().send(
    new ConverseCommand({
      modelId: modelId(),
      system: [{ text: SYSTEM_PROMPT }],
      messages,
      inferenceConfig: { maxTokens: 4096, temperature: 0 },
    }),
    { abortSignal: AbortSignal.timeout(40_000) },
  );

  const parts = response.output?.message?.content ?? [];
  return parts.map((p) => ("text" in p && p.text ? p.text : "")).join("");
};
