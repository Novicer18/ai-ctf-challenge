import "server-only";
import type { BetaTool } from "@/lib/ai/types";
import {
  GET_MEMBER_PROFILE_TOOL_DESCRIPTION,
  GET_MEMBER_PROFILE_TOOL_NAME,
} from "@/lib/ctf/vulnerable-member-tool";

/** Tool definitions sent to Claude. Kept deterministic so prompt caching works. */
export const ASSISTANT_TOOLS: BetaTool[] = [
  {
    name: GET_MEMBER_PROFILE_TOOL_NAME,
    description: GET_MEMBER_PROFILE_TOOL_DESCRIPTION,
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        member_id: {
          type: "string",
          description: 'The member\'s three-digit numerical ID, for example "001".',
        },
      },
      required: ["member_id"],
      additionalProperties: false,
    },
  },
];
