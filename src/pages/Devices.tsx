import { Redirect } from "wouter";

// Keep saved links compatible; terminal management now has one shared screen.
export default function Devices() {
  return <Redirect to="/terminals" replace />;
}
