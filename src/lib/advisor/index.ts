import { httpAdvisor } from './http';
import { ruleAdvisor } from './rules';
import type { Advisor } from './types';

const url = import.meta.env.PUBLIC_ADVISOR_URL as string | undefined;

export const advisor: Advisor = url ? httpAdvisor(url) : ruleAdvisor;
