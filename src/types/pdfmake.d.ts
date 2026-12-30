declare module "pdfmake/build/pdfmake" {
    type PdfMakeBrowser = {
        createPdf(definition: unknown): {
            getBlob(): Promise<Blob>;
        };
    };

    const pdfMake: PdfMakeBrowser;
    export default pdfMake;
}

declare module "pdfmake/build/vfs_fonts";
