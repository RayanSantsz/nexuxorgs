import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "./overview";

export const Route = createFileRoute("/")({ component: DashboardPage });
