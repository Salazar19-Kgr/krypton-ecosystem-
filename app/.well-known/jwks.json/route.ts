import { jwks } from "@/lib/krypton/id/discovery";

export async function GET() {
  return jwks();
}
