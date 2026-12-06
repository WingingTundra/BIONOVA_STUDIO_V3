# BioNOVA Pluggable Python Certificate Generator Slot

Place your Python PDF certificate generator script at:

```
scripts/certificates/generate_certificates.py
```

When present, the Superadmin Certificates Manager automatically detects the script (`mode: "python_active"`) and invokes it safely without shell interpolation:

```bash
python3 scripts/certificates/generate_certificates.py \
  --manifest <path/to/manifest.json> \
  --output-dir <path/to/public/uploads> \
  --result <path/to/result.json>
```

## Input (`manifest.json`)

```json
{
  "jobId": "batch-...",
  "courseId": "course-id",
  "courseTitle": "عنوان دوره یا رویداد",
  "title": "گواهی‌نامه رسمی پایان دوره",
  "docType": "certificate",
  "issuedBy": "شورای علمی و آموزشی بایونوا",
  "issuedAt": "2026-11-29T12:00:00.000Z",
  "verifyBaseUrl": "https://bionovaac.ir/verify-certificate",
  "outputDir": "/abs/path/public/uploads",
  "sourceExcelPath": "/abs/path/participants.xlsx",
  "recipients": [
    {
      "rowIndex": 2,
      "userId": "user-id",
      "name": "نام و نام خانوادگی",
      "email": "user@example.com",
      "phone": "09120000000",
      "nationalCode": "0012345678",
      "verificationCode": "BNV-2026-A1B2C3D4",
      "verifyUrl": "https://bionovaac.ir/verify-certificate/BNV-2026-A1B2C3D4",
      "outputFileName": "cert-BNV-2026-A1B2C3D4.pdf",
      "extra": {}
    }
  ]
}
```

## Output

1. Write each participant's PDF to `<output-dir>/<outputFileName>` (e.g., `cert-BNV-2026-A1B2C3D4.pdf`).
2. Embed `verificationCode` and a QR code pointing to `verifyUrl` so anyone scanning the certificate lands directly on `/verify-certificate/<verificationCode>`.
3. Optionally write a JSON mapping to `--result` (or stdout):

```json
{
  "BNV-2026-A1B2C3D4": {
    "fileName": "cert-BNV-2026-A1B2C3D4.pdf"
  }
}
```

Every issued certificate is automatically linked to the matching user account, triggers an instant in-app notification pointing to `/dashboard?tab=certificates`, and is immediately verifiable via `/verify-certificate/<verificationCode>`.
