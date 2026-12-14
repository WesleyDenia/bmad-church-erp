import { proxyTemplate } from "@/app/api/communications/templates/template-proxy";

type Context = { params: Promise<{ key: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  return proxyTemplate(request, (await params).key);
}

export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  return proxyTemplate(request, (await params).key);
}
