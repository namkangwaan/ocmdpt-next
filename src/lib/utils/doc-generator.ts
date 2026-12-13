/**
 * Interface for the official document payload
 */
interface OfficialDocPayload {
  order_no: string;
  subject: string;
  unit_name: string;
  date_official: string;
  year_be: string;
  [key: string]: string | number | boolean | undefined;
}

/**
 * Generates an official Word document from a template file.
 * @param templateUrl Path to the .docx/.dotx file in the public folder
 * @param orderId UUID of the order to fetch data for
 * @param fileName Desired name for the output file
 */
export async function generateOfficialDoc(
  templateUrl: string,
  orderId: string,
  fileName: string = "official-document.docx"
) {
  try {
    // 1. Fetch data payload from Backend API
    const response = await fetch(`/api/reports/export-payload/${orderId}`, {
      headers: { "X-Requested-With": "XMLHttpRequest" }
    });
    const result = await response.json();
    
    if (!result.success) throw new Error("Failed to fetch order data");
    
    const data: OfficialDocPayload = result.data;

    // 2. Load the template file
    const templateResponse = await fetch(templateUrl);
    const content = await templateResponse.arrayBuffer();

    // 3. Lazy-load PizZip, Docxtemplater, and file-saver on demand
    const [{ default: PizZip }, { default: Docxtemplater }, { saveAs }] = await Promise.all([
      import("pizzip"),
      import("docxtemplater"),
      import("file-saver"),
    ]);

    // 4. Initialize PizZip and Docxtemplater
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    // 5. Render the document with data
    // Note: We ensured numerals are Thai via the Backend API / Utility
    doc.render(data);

    // 6. Generate and download
    const out = doc.getZip().generate({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    saveAs(out, fileName);
    return true;
  } catch (err) {
    console.error("Document generation error:", err);
    return false;
  }
}
