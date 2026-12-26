import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { resetDemo } from '../src/store';

window.scrollTo = () => {};
beforeEach(() => { localStorage.clear(); resetDemo(true); });
afterEach(() => cleanup());
