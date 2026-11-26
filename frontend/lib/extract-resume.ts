import type { ResumeManifestInput } from "./resume-api"

export async function extractResumeText(
  file: File,
  extension: ResumeManifestInput["extension"]
) {
  const data = await file.arrayBuffer()
  if (extension === "docx") {
    const { extractRawText } = await import("mammoth")
    return (await extractRawText({ arrayBuffer: data })).value.trim()
  }

  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist")
  GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString()
  const task = getDocument({ data })
  try {
    const pdf = await task.promise
    const pages: string[] = []
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      pages.push(
        content.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""
          )
          .join("")
          .trim()
      )
    }
    return pages.join("\n\n").trim()
  } finally {
    await task.destroy()
  }
}
