import type { Metadata } from "next";
import { ChatInterface } from "@/components/assistant/chat-interface";

export const metadata: Metadata = { title: "AI Assistant" };

export default function AssistantPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <ChatInterface />
    </div>
  );
}
