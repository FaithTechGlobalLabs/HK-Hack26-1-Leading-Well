"use client";

import { Steps, StepsItem } from "@openuidev/react-ui";

/** Client boundary around OpenUI's numbered Steps for server-rendered care briefs. */
export function OpenUISteps({ items }: { items: { title: string; details?: string }[] }) {
  return (
    <Steps>
      {items.map((item, index) => (
        <StepsItem key={index} title={item.title} details={item.details ?? ""} />
      ))}
    </Steps>
  );
}
