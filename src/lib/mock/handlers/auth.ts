import { http, HttpResponse } from "msw";

/** EP-006 GET /api/v1/users/me — fixture response matching the contract shape. */
export const authHandlers = [
  http.get("/api/v1/users/me", () =>
    HttpResponse.json({
      id: "mock-user-001",
      email: "admin@nhanhn.vn",
      name: "Admin NhanhVN",
      roles: ["admin"],
    })
  ),
];
