declare module "pdfmake/build/pdfmake.js" {
  interface PdfDocument {
    getStream(): Promise<unknown>;
  }

  const pdfMake: {
    addVirtualFileSystem(files: Record<string, string>): void;
    setFonts(
      fonts: Record<string, { normal: string; bold: string; italics: string; bolditalics: string }>,
    ): void;
    createPdf(
      definition: Record<string, unknown>,
      options?: { bufferPages?: boolean },
    ): PdfDocument;
  };

  export default pdfMake;
}
