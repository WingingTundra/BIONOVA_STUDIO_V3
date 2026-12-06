import { downloadPersianCsv } from './csvExport'

export interface ExcelColumn<T = any> {
  key: string
  header: string
  width?: number
  type?: 'String' | 'Number'
  value?: (row: T) => any
}

export interface ExcelSheet<T = any> {
  name: string
  columns: ExcelColumn<T>[]
  rows: T[]
}

const FORMULA_START = /^[=+\-@\t\r]/

function sanitizeCellString(raw: unknown): string {
  const s = String(raw ?? '')
  return FORMULA_START.test(s) ? `'${s}` : s
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function sanitizeSheetName(name: string, index: number): string {
  const cleaned = String(name || `Sheet${index + 1}`)
    .replace(/[\[\]:*?/\\]/g, ' ')
    .trim()
    .slice(0, 31)
  return cleaned || `Sheet${index + 1}`
}

export function buildExcelWorkbookXml(sheets: ExcelSheet[]): string {
  const usedNames = new Set<string>()
  const worksheetsXml = sheets
    .map((sheet, idx) => {
      let baseName = sanitizeSheetName(sheet.name, idx)
      let finalName = baseName
      let suffix = 2
      while (usedNames.has(finalName.toLowerCase())) {
        const tag = ` ${suffix++}`
        finalName = `${baseName.slice(0, 31 - tag.length)}${tag}`
      }
      usedNames.add(finalName.toLowerCase())

      const colsXml = sheet.columns
        .map((col) => {
          const width = Math.max(70, Math.min(340, col.width || 135))
          return `<Column ss:AutoFitWidth="1" ss:Width="${width}"/>`
        })
        .join('')

      const headerRowXml =
        '<Row ss:Height="26">' +
        sheet.columns
          .map(
            (col) =>
              `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(sanitizeCellString(col.header))}</Data></Cell>`
          )
          .join('') +
        '</Row>'

      const dataRowsXml = sheet.rows
        .map((row, rowIdx) => {
          const styleId = rowIdx % 2 === 1 ? 'AltRow' : 'DefaultCell'
          const cells = sheet.columns
            .map((col) => {
              const rawVal = col.value ? col.value(row) : row?.[col.key]
              if (col.type === 'Number' && rawVal !== '' && rawVal !== null && rawVal !== undefined && Number.isFinite(Number(rawVal))) {
                return `<Cell ss:StyleID="${styleId}Num"><Data ss:Type="Number">${Number(rawVal)}</Data></Cell>`
              }
              return `<Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(sanitizeCellString(rawVal))}</Data></Cell>`
            })
            .join('')
          return `<Row ss:Height="22">${cells}</Row>`
        })
        .join('')

      return `<Worksheet ss:Name="${escapeXml(finalName)}" ss:RightToLeft="1">
  <Table ss:ExpandedColumnCount="${Math.max(1, sheet.columns.length)}" ss:ExpandedRowCount="${sheet.rows.length + 1}">
    ${colsXml}
    ${headerRowXml}
    ${dataRowsXml}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
    <DisplayRightToLeft/>
    <FreezePanes/>
    <FrozenNoSplit/>
    <SplitHorizontal>1</SplitHorizontal>
    <TopRowBottomPane>1</TopRowBottomPane>
    <ActivePane>2</ActivePane>
  </WorksheetOptions>
</Worksheet>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Author>BioNOVA Admin</Author>
  <Created>${new Date().toISOString()}</Created>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:ReadingOrder="RightToLeft" ss:WrapText="1"/>
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:ReadingOrder="RightToLeft" ss:WrapText="1"/>
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
   </Borders>
  </Style>
  <Style ss:ID="DefaultCell">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:ReadingOrder="RightToLeft" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="DefaultCellNum">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <NumberFormat ss:Format="#,##0"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="AltRow">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:ReadingOrder="RightToLeft" ss:WrapText="1"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="AltRowNum">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
 </Styles>
 ${worksheetsXml}
</Workbook>`
}

export function downloadExcelWorkbook(fileName: string, sheets: ExcelSheet[]): void {
  const xml = buildExcelWorkbookXml(sheets)
  const safeName = fileName.endsWith('.xls') ? fileName : `${fileName}.xls`
  const blob = new Blob(['\uFEFF' + xml], { type: 'application/vnd.ms-excel;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadSingleSheetExcel<T = any>(
  fileName: string,
  sheetName: string,
  columns: ExcelColumn<T>[],
  rows: T[]
): void {
  downloadExcelWorkbook(fileName, [{ name: sheetName, columns, rows }])
}

export function downloadCsv(
  fileName: string,
  rows: Array<Record<string, any>>,
  columns: Array<{ key: string; label: string }>
): void {
  const headers = columns.map((c) => c.label)
  const matrix = rows.map((row) => columns.map((c) => row?.[c.key] ?? ''))
  downloadPersianCsv(fileName, headers, matrix)
}

export { downloadPersianCsv }
