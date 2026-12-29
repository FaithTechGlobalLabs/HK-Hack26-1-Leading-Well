"use client";

export {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@openuidev/react-ui";

/** Container override so the app's own focusable region owns horizontal scrolling. */
export const TABLE_CONTAINER_CLASS = "!overflow-visible !rounded-none !border-0";
