import { discovery } from "@/lib/krypton/id/discovery";

export function GET(request: Request) {
  return discovery(request);
}
