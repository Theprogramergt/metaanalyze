import type { ApiClient } from './types';
import { httpClient } from './httpClient';
export const api: ApiClient = httpClient;
export type { ApiClient } from './types';
