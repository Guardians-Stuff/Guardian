import Mongoose from 'mongoose';

export default class ExpiringDocumentManager<T extends Mongoose.Document> {
    private model: Mongoose.Model<T>;
    private timeField: string;
    private expiredFunction: (document: T) => Promise<unknown>;
    private query: Mongoose.FilterQuery<T>;
    private documents: Array<T> = [];
    private checkTimeout: NodeJS.Timeout | null | Promise<NodeJS.Timeout | null> = null;


    constructor(
        model: Mongoose.Model<T>,
        timeField: string,
        expiredFunction: (document: T) => Promise<unknown>,
        query: Mongoose.FilterQuery<T> = {}
    ) {
        this.model = model;
        this.timeField = timeField;
        this.expiredFunction = expiredFunction;
        this.query = query;
    }

    async init() {

        this.documents = await this.model
            .find({ ...this.query, [this.timeField]: { $ne: Infinity } })
            .sort({ [this.timeField]: 1 });

        this.checkTimeout = this.checkForExpired() as any;
        await this.checkTimeout;
    }


    private async checkForExpired(): Promise<NodeJS.Timeout | null> {
        const executionTime = Date.now();
        const expiredDocuments = this.documents.filter(
            (document) => executionTime >= (document.get(this.timeField) as number)
        );
        this.documents = this.documents.filter(
            (document) => executionTime < (document.get(this.timeField) as number)
        );

        const updatedDocuments = (
            await Promise.all(expiredDocuments.map((document) => this.expiredFunction(document)))
        )
            .filter(
                (document): document is T =>
                    document instanceof Mongoose.Document &&
                    (document.get(this.timeField) as number) > executionTime
            );

        if (updatedDocuments.length > 0) {
            this.documents.push(...updatedDocuments);
            this.documents.sort(
                (a, b) => (a.get(this.timeField) as number) - (b.get(this.timeField) as number)
            );
        }

        if (this.documents[0]) {
            const nextExpiration = this.documents[0].get(this.timeField) as number;
            if (Date.now() >= nextExpiration) return this.checkForExpired();

            const delay = Math.min(2147483647, nextExpiration - Date.now());
            return (this.checkTimeout = setTimeout(() => {
                this.checkTimeout = this.checkForExpired() as any;
            }, delay));
        }

        return (this.checkTimeout = null);
    }

    async addNewDocument(document: T) {
        if (!document) throw new Error('No document provided');
        this.checkTimeout = await this.checkTimeout;

        const nextExpiration = this.documents[0]?.get(this.timeField) as number | undefined;

        if (this.checkTimeout && nextExpiration !== undefined) {

            if ((document.get(this.timeField) as number) - nextExpiration < 0) {

                clearTimeout(this.checkTimeout as NodeJS.Timeout);
                this.checkTimeout = null;

                this.documents.unshift(document);
                const delay = Math.min(
                    2147483647,
                    (this.documents[0].get(this.timeField) as number) - Date.now()
                );
                this.checkTimeout = setTimeout(() => {
                    this.checkTimeout = this.checkForExpired() as any;
                }, delay);
            } else {
                this.documents.push(document);
                this.documents.sort(
                    (a, b) => (a.get(this.timeField) as number) - (b.get(this.timeField) as number)
                );
            }
        } else {
            this.documents.push(document);
            const delay = Math.min(
                2147483647,
                (this.documents[0].get(this.timeField) as number) - Date.now()
            );
            this.checkTimeout = setTimeout(() => {
                this.checkTimeout = this.checkForExpired() as any;
            }, delay);
        }
    }

    async updateDocument(document: T) {
        if (!document) throw new Error('No document provided');
        if (this.documents.filter((doc) => doc.id === document.id).length === 0)
            return this.addNewDocument(document);

        this.checkTimeout = await this.checkTimeout;

        const firstDoc = this.documents[0];
        if (this.checkTimeout && firstDoc) {

            if (firstDoc.id === document.id) {

                clearTimeout(this.checkTimeout as NodeJS.Timeout);
                this.checkTimeout = null;

                this.documents = [
                    document,
                    ...this.documents.filter((doc) => doc.id !== document.id),
                ];
                this.documents.sort(
                    (a, b) => (a.get(this.timeField) as number) - (b.get(this.timeField) as number)
                );
                const delay = Math.min(
                    2147483647,
                    (this.documents[0].get(this.timeField) as number) - Date.now()
                );
                this.checkTimeout = setTimeout(() => {
                    this.checkTimeout = this.checkForExpired() as any;
                }, delay);
            } else {
                this.documents = [
                    ...this.documents.filter((doc) => doc.id !== document.id),
                    document,
                ];
                this.documents.sort(
                    (a, b) => (a.get(this.timeField) as number) - (b.get(this.timeField) as number)
                );
                const delay = Math.min(
                    2147483647,
                    (this.documents[0].get(this.timeField) as number) - Date.now()
                );
                this.checkTimeout = setTimeout(() => {
                    this.checkTimeout = this.checkForExpired() as any;
                }, delay);
            }
        } else {

            this.documents.push(document);
            const delay = Math.min(
                2147483647,
                (this.documents[0]!.get(this.timeField) as number) - Date.now()
            );
            this.checkTimeout = setTimeout(() => {
                this.checkTimeout = this.checkForExpired() as any;
            }, delay);
        }
    }

    async removeDocument(document: T) {
        if (!document) throw new Error('No document provided');
        if (this.documents.filter((doc) => doc.id === document.id).length === 0) return;

        this.checkTimeout = await this.checkTimeout;
        const firstDoc = this.documents[0];
        if (this.checkTimeout && firstDoc?.id === document.id && this.documents[1]) {

            clearTimeout(this.checkTimeout as NodeJS.Timeout);
            this.checkTimeout = null;

            const delay = Math.min(
                2147483647,
                (this.documents[1].get(this.timeField) as number) - Date.now()
            );
            this.checkTimeout = setTimeout(() => {
                this.checkTimeout = this.checkForExpired() as any;
            }, delay);
        }

        this.documents = this.documents.filter((doc) => doc.id !== document.id);
    }
}
