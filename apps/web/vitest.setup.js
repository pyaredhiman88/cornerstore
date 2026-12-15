import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// take the drawn component off the pretend page after every test
afterEach(cleanup);
