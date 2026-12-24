const KEYS_KEY = "vs.apiKeys";
const ENDPOINT_KEY = "vs.endpoint";
const WORKFLOW_KEY = "vs.workflow";

export function getApiKeys(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEYS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function setApiKey(providerId: string, key: string) {
  const all = getApiKeys();
  if (key) all[providerId] = key;
  else delete all[providerId];
  localStorage.setItem(KEYS_KEY, JSON.stringify(all));
}

export function getApiKey(providerId: string): string | undefined {
  return getApiKeys()[providerId];
}

export function getEndpoint(): string {
  return localStorage.getItem(ENDPOINT_KEY) || "http://127.0.0.1:8188";
}

export function setEndpoint(v: string) {
  localStorage.setItem(ENDPOINT_KEY, v);
}

export function getWorkflow(): string {
  return localStorage.getItem(WORKFLOW_KEY) || "";
}

export function setWorkflow(v: string) {
  localStorage.setItem(WORKFLOW_KEY, v);
}
