export interface StoredFile {
    path: string;
    publicUrl: string;
}

export abstract class FileStorage {
    abstract upload(path: string, content: Buffer, contentType: string): Promise<StoredFile>;

    abstract remove(path: string): Promise<void>;

    abstract pathFromPublicUrl(publicUrl: string): string | null;
}
