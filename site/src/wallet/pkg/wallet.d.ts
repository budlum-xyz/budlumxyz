/* tslint:disable */
/* eslint-disable */

/**
 * A wallet that was opened on the page. It is wiped when it is let go.
 */
export class Opened {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The address, 64 characters.
     */
    address(): string;
    /**
     * A new wallet from 32 random bytes.
     *
     * # Errors
     *
     * When the bytes are not 32, or are all the same.
     */
    static fresh(entropy: Uint8Array | number[]): Opened;
    /**
     * The wallet of 24 words.
     *
     * # Errors
     *
     * When there are not 24 words, one of them is not on the list, or the
     * last does not fit the others.
     */
    static known(words: string): Opened;
    /**
     * The proof that this account takes the place `x`, `y`. `time` is in
     * milliseconds; `random` hedges the ML-DSA signature.
     *
     * # Errors
     *
     * When the place is outside the land, or there are not 32 random bytes.
     */
    place(chain: number, x: number, y: number, time: number, random: Uint8Array | number[]): Uint8Array;
    /**
     * The 24 words, to be written down.
     */
    words(): string;
}

/**
 * Twenty-four words that open nothing anybody has: the page lays some of them
 * between the missing ones, and whoever wrote theirs down picks the right ones.
 *
 * # Errors
 *
 * When there are not 32 random bytes.
 */
export function others(random: Uint8Array | number[]): string;

/**
 * Whether the account of `address` took the place `x`, `y` at `time`.
 */
export function placed(address: string, chain: number, x: number, y: number, time: number, proof: Uint8Array | number[]): boolean;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_opened_free: (a: number, b: number) => void;
    readonly opened_address: (a: number) => [number, number];
    readonly opened_fresh: (a: number, b: number) => [number, number, number];
    readonly opened_known: (a: number, b: number) => [number, number, number];
    readonly opened_place: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly opened_words: (a: number) => [number, number];
    readonly others: (a: number, b: number) => [number, number, number, number];
    readonly placed: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
