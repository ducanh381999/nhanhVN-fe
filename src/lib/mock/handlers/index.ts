import { authHandlers } from "./auth";
import { productsHandlers } from "./products";
import { dashboardHandlers } from "./dashboard";
import { customersHandlers } from "./customers";

export const handlers = [...authHandlers, ...productsHandlers, ...dashboardHandlers, ...customersHandlers];
