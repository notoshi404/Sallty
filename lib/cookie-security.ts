export function isSecureRequest(request: Request): boolean {
     const forwardedProto = request.headers
          .get("x-forwarded-proto")
          ?.split(",")[0]
          .trim()
          .toLowerCase();

     return forwardedProto
          ? forwardedProto === "https"
          : new URL(request.url).protocol === "https:";
}

export function getRequestOrigin(request: Request): string | null {
     const requestUrl = new URL(request.url);
     const forwardedProto = request.headers
          .get("x-forwarded-proto")
          ?.split(",")[0]
          .trim()
          .toLowerCase();
     const forwardedHost = request.headers
          .get("x-forwarded-host")
          ?.split(",")[0]
          .trim();
     const host = forwardedHost || request.headers.get("host") || requestUrl.host;
     const protocol = forwardedProto || requestUrl.protocol.slice(0, -1);

     if (protocol !== "http" && protocol !== "https") {
          return null;
     }

     try {
          return new URL(`${protocol}://${host}`).origin;
     } catch {
          return null;
     }
}
