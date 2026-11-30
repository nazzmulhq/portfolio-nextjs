declare module "vscode" {
    export interface Disposable {
        dispose(): unknown;
    }

    export interface Event<T> {
        (listener: (e: T) => unknown, thisArgs?: unknown, disposables?: Disposable[]): Disposable;
    }

    export class EventEmitter<T> {
        readonly event: Event<T>;
        fire(data: T): void;
        dispose(): void;
    }

    export interface SecretStorageChangeEvent {
        readonly key: string;
    }

    export interface SecretStorage {
        get(key: string): Thenable<string | undefined>;
        store(key: string, value: string): Thenable<void>;
        delete(key: string): Thenable<void>;
        readonly onDidChange: Event<SecretStorageChangeEvent>;
    }

    export interface Memento {
        get<T>(key: string): T | undefined;
        get<T>(key: string, defaultValue: T): T;
        update(key: string, value: unknown): Thenable<void>;
    }

    export interface ExtensionContext {
        readonly secrets: SecretStorage;
        readonly globalState: Memento;
        readonly subscriptions: Disposable[];
        readonly extension: { readonly packageJSON: { readonly version?: string } };
    }

    export class Uri {
        static parse(value: string, strict?: boolean): Uri;
        readonly scheme: string;
        readonly authority: string;
        readonly path: string;
        readonly query: string;
        toString(skipEncoding?: boolean): string;
    }

    export interface UriHandler {
        handleUri(uri: Uri): void | Promise<void>;
    }

    export enum StatusBarAlignment {
        Left = 1,
        Right = 2,
    }

    export interface StatusBarItem extends Disposable {
        text: string;
        tooltip?: string;
        command?: string;
        show(): void;
        hide(): void;
    }

    export interface WorkspaceConfiguration {
        get<T>(section: string): T | undefined;
        get<T>(section: string, defaultValue: T): T;
    }

    export namespace workspace {
        export function getConfiguration(section?: string): WorkspaceConfiguration;
    }

    export namespace window {
        export function showInformationMessage<T extends string>(
            message: string,
            ...items: T[]
        ): Thenable<T | undefined>;
        export function showWarningMessage<T extends string>(
            message: string,
            ...items: T[]
        ): Thenable<T | undefined>;
        export function showErrorMessage<T extends string>(
            message: string,
            ...items: T[]
        ): Thenable<T | undefined>;
        export function showInputBox(options?: {
            prompt?: string;
            placeHolder?: string;
        }): Thenable<string | undefined>;
        export function registerUriHandler(handler: UriHandler): Disposable;
        export function createStatusBarItem(
            alignment?: StatusBarAlignment,
            priority?: number,
        ): StatusBarItem;
    }

    export namespace env {
        export function openExternal(target: Uri): Thenable<boolean>;
        export const clipboard: {
            writeText(value: string): Thenable<void>;
        };
    }

    export namespace commands {
        export function registerCommand(
            command: string,
            callback: (...args: unknown[]) => unknown,
        ): Disposable;
    }
}
