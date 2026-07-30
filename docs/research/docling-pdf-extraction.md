---
slug: docling-pdf-extraction
title: Docling IBM Research PDF Extraction - DocumentConverter, Layout Analysis, and Structured Data Extraction
aliases:
  [docling, ibm-docling, document-converter, pdf-parsing, docling-pydantic]
tags:
  [
    docling,
    ibm-research,
    pdf-extraction,
    document-converter,
    layout-analysis,
    table-extraction,
    ocr,
    pydantic,
    structured-data,
    rag,
    python,
    ai-models,
    doclaynet,
    tableformer,
    markdown-export,
    json-export,
    pipeline-configuration,
  ]
researched_at: 2026-02-02T00:00:00.000Z
expires_at: 2026-03-04T00:00:00.000Z
sources:
  - url: https://docling-project.github.io/docling/
    title: Docling Official Documentation
  - url: https://research.ibm.com/publications/docling-an-efficient-open-source-toolkit-for-ai-driven-document-conversion
    title: Docling Technical Paper (AAAI 2025)
  - url: https://arxiv.org/html/2501.17887v1
    title: Docling arXiv Paper
  - url: https://pypi.org/project/docling/
    title: Docling PyPI Package (v2.71.0 as of Feb 2026)
---

# Docling: IBM Research PDF Extraction & Document Intelligence

## Overview

**Docling** is an open-source document processing toolkit developed by the AI for Knowledge team at **IBM Research Zurich**. It provides state-of-the-art PDF extraction capabilities, converting complex documents (PDF, DOCX, PPTX, HTML, Images) into richly structured representations for downstream AI workflows, particularly RAG (Retrieval-Augmented Generation) systems.

**Key Value Proposition:**

- **Layout-aware extraction**: Preserves document structure (headers, tables, columns) using AI models
- **Advanced table extraction**: Converts complex tables to structured data (pandas DataFrames, JSON)
- **Unified data model**: `DoclingDocument` format captures text, structure, spatial layout, and metadata
- **Multiple export formats**: Markdown, JSON, HTML, Doctags
- **Modular pipeline**: Configurable OCR, table structure recognition, formula enrichment
- **Production-ready**: Runs on commodity hardware (CPU), with GPU acceleration support

**Latest Version:** 2.71.0 (as of Feb 2026)

**Installation:**

```bash
pip install docling
```

---

## Core Architecture

### DocumentConverter API

The `DocumentConverter` is the main entry point for document processing. It orchestrates a configurable pipeline of models for layout analysis, OCR, table structure recognition, and more.

**Basic Usage:**

```python
from docling.document_converter import DocumentConverter

# Simple conversion (uses defaults)
converter = DocumentConverter()
result = converter.convert("document.pdf")
doc = result.document

# Export to markdown
markdown_output = doc.export_to_markdown()

# Export to JSON
json_output = doc.export_to_dict()
```

**Advanced Configuration with PdfPipelineOptions:**

```python
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableStructureOptions
from docling.datamodel.base_models import InputFormat
from docling.datamodel.accelerator_options import AcceleratorOptions, AcceleratorDevice

# Configure PDF pipeline
pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = True  # Enable OCR for scanned PDFs
pipeline_options.do_table_structure = True  # Enable table structure recognition
pipeline_options.table_structure_options = TableStructureOptions(
    do_cell_matching=True  # Match cell content to structure
)

# OCR language configuration
pipeline_options.ocr_options.lang = ["en", "pt"]  # English + Portuguese

# GPU/CPU configuration
pipeline_options.accelerator_options = AcceleratorOptions(
    num_threads=4,
    device=AcceleratorDevice.AUTO  # AUTO, CPU, CUDA, MPS
)

# Create converter with custom options
converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(
            pipeline_options=pipeline_options
        )
    }
)

result = converter.convert("complex_document.pdf")
```

---

## Layout Analysis Configuration

Docling uses **state-of-the-art AI models** for layout understanding, not rule-based heuristics.

### Layout Analysis Models

**Current Default: Heron Model (based on RT-DETRv2)**

- **23.5% improvement in mAP** over previous models
- **28ms per page** on A100 GPU
- Trained on **DocLayNet dataset** (80k+ annotated pages)
- Detects: paragraphs, titles, sections, lists, tables, figures, page headers/footers, captions

**Model capabilities:**

- Multi-column layout understanding
- Reading order preservation (critical for multi-column PDFs)
- Bounding box prediction with confidence scores
- Element classification (text, table, figure, formula, etc.)

### Handling Multi-Column Documents

Docling excels at **maintaining logical reading order** in complex layouts:

```python
# No special configuration needed - Heron model handles this automatically
converter = DocumentConverter()
result = converter.convert("two_column_academic_paper.pdf")

# Markdown export preserves logical reading flow
markdown = result.document.export_to_markdown()
```

**Why this matters for dictionaries/glossaries:**

- Two-column dictionary PDFs (term | definition) are correctly parsed
- Reading order prevents "word salad" where columns get interleaved
- Table detection can identify structured glossary layouts

### Pipeline Backends

Docling supports multiple PDF backends:

```python
from docling.backend.pypdfium2_backend import PyPdfiumDocumentBackend
from docling.backend.docling_parse_backend import DoclingParseDocumentBackend

# PyPdfium backend (fast, good for text-based PDFs)
converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(
            backend=PyPdfiumDocumentBackend,
            pipeline_options=pipeline_options
        )
    }
)

# Docling Parse backend (default, best for complex layouts)
converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(
            backend=DoclingParseDocumentBackend,  # Default
            pipeline_options=pipeline_options
        )
    }
)
```

---

## Table Extraction & Structured Data

### TableFormer Model

Docling uses **TableFormer**, a state-of-the-art table structure recognition model:

- **97.9% accuracy** in complex table extraction (benchmark results)
- Converts tables to pandas DataFrames, JSON, or Markdown
- Handles merged cells, nested headers, multi-line cells

### Extracting Tables

```python
from docling.document_converter import DocumentConverter
import pandas as pd

converter = DocumentConverter()
result = converter.convert("document_with_tables.pdf")
doc = result.document

# Iterate over all tables
for table_ix, table in enumerate(doc.tables):
    # Convert to pandas DataFrame
    table_df: pd.DataFrame = table.export_to_dataframe(doc=doc)

    # Get page number
    page_number = table.prov[0].page_no if table.prov else "Unknown"

    print(f"\n--- Table {table_ix+1} (Page {page_number}) ---")
    print(table_df.to_markdown(index=False))

    # Export to CSV
    table_df.to_csv(f"table_{table_ix+1}.csv", index=False)
```

### Table Configuration Options

```python
from docling.datamodel.pipeline_options import TableStructureOptions

table_options = TableStructureOptions(
    do_cell_matching=True,  # Match extracted text to table cells
    # Additional options available in latest versions
)

pipeline_options = PdfPipelineOptions()
pipeline_options.do_table_structure = True
pipeline_options.table_structure_options = table_options
```

---

## Schema-Based Extraction with Pydantic

While Docling doesn't natively integrate Pydantic models in its core API (as of v2.71.0), you can **extract structured data** by combining Docling with LLMs or custom extraction logic.

### Pattern 1: Docling + LLM + Pydantic

```python
from docling.document_converter import DocumentConverter
from pydantic import BaseModel, Field
from typing import List
import openai  # or any LLM client

# Define your schema
class DictionaryEntry(BaseModel):
    term: str = Field(description="The term being defined")
    definition: str = Field(description="The definition of the term")
    page_number: int = Field(description="Page number where entry appears")

class Glossary(BaseModel):
    entries: List[DictionaryEntry]

# Extract document structure with Docling
converter = DocumentConverter()
result = converter.convert("dictionary.pdf")
markdown_content = result.document.export_to_markdown()

# Use LLM to extract structured data
prompt = f"""
Extract all dictionary entries from the following document.
Return as JSON matching this schema: {Glossary.model_json_schema()}

Document:
{markdown_content}
"""

# Get LLM response (example with OpenAI)
response = openai.ChatCompletion.create(
    model="gpt-4",
    messages=[{"role": "user", "content": prompt}],
    response_format={"type": "json_object"}
)

# Parse with Pydantic
glossary = Glossary.model_validate_json(response.choices[0].message.content)
```

### Pattern 2: Rule-Based Extraction from DoclingDocument

```python
from docling.document_converter import DocumentConverter
from typing import List, Dict, Any
import json

def extract_glossary_entries(doc) -> List[Dict[str, Any]]:
    """Extract dictionary entries using Docling's structured output"""
    entries = []

    # Iterate through document items
    for item, level in doc.iterate_items():
        # Example: detect glossary entries by pattern
        # This is custom logic based on your document structure
        if hasattr(item, 'text'):
            text = item.text

            # Simple heuristic: term followed by dash/colon
            if ' - ' in text or ': ' in text:
                parts = text.split(' - ', 1) if ' - ' in text else text.split(': ', 1)
                if len(parts) == 2:
                    term, definition = parts
                    page_no = item.prov[0].page_no if hasattr(item, 'prov') and item.prov else None

                    entries.append({
                        'term': term.strip(),
                        'definition': definition.strip(),
                        'page_number': page_no
                    })

    return entries

converter = DocumentConverter()
result = converter.convert("glossary.pdf")
doc = result.document

entries = extract_glossary_entries(doc)
print(json.dumps(entries, indent=2))
```

### Pattern 3: Using Docling with Information Extraction API (Beta)

Docling v2.x introduced **structured information extraction** (beta):

```python
from docling.document_converter import DocumentConverter
# Note: Exact API may vary - check latest docs

# This feature is experimental as of v2.71.0
# Allows defining extraction schemas directly
```

---

## Export Formats & Best Practices

### When to Use Each Format

| Format                                            | Use Case                                               | Pros                                            | Cons                           |
| ------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------- | ------------------------------ |
| **Markdown**                                      | RAG ingestion, human readability, LLM prompts          | Preserves structure, readable, widely supported | Loses some spatial metadata    |
| **JSON** (`export_to_dict()`)                     | Structured data pipelines, custom processing, archival | Full fidelity, includes bboxes/provenance       | Large files, complex structure |
| **Doctags**                                       | IBM-specific workflows, full semantic markup           | Captures all page elements with location        | Proprietary format             |
| **Text** (`export_to_markdown(strict_text=True)`) | Plain text search, simple NLP                          | Lightweight                                     | Loses all structure            |

### Export Code Examples

```python
from docling.document_converter import DocumentConverter
from pathlib import Path
import json

converter = DocumentConverter()
result = converter.convert("document.pdf")
doc = result.document

output_dir = Path("output")
output_dir.mkdir(exist_ok=True)

# 1. Markdown (recommended for RAG)
markdown = doc.export_to_markdown()
(output_dir / "document.md").write_text(markdown, encoding="utf-8")

# 2. JSON (full structured data)
json_data = doc.export_to_dict()
(output_dir / "document.json").write_text(
    json.dumps(json_data, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

# 3. Plain text
plain_text = doc.export_to_markdown(strict_text=True)
(output_dir / "document.txt").write_text(plain_text, encoding="utf-8")

# 4. Doctags (IBM format)
doctags = doc.export_to_doctags()
(output_dir / "document.doctags").write_text(doctags, encoding="utf-8")
```

---

## OCR Configuration

Docling supports multiple OCR engines for scanned PDFs and images.

### OCR Engine Options

```python
from docling.datamodel.pipeline_options import (
    PdfPipelineOptions,
    EasyOcrOptions,
    TesseractOcrOptions,
    TesseractCliOcrOptions,
    OcrMacOptions  # macOS only
)

# 1. EasyOCR (default, good accuracy, GPU support)
pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = True
pipeline_options.ocr_options = EasyOcrOptions(
    force_full_page_ocr=False,  # Only OCR where text layer missing
    lang=["en", "pt"]  # Language codes
)

# 2. Tesseract (fast, CPU-only)
pipeline_options.ocr_options = TesseractOcrOptions(
    lang=["eng", "por"]  # Tesseract language codes
)

# 3. Tesseract CLI (direct Tesseract binary)
pipeline_options.ocr_options = TesseractCliOcrOptions()

# 4. ocrmac (macOS native, very fast)
pipeline_options.ocr_options = OcrMacOptions()
```

### OCR Best Practices

**For Dictionary/Glossary PDFs:**

```python
# Recommended configuration for high-quality text extraction
pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = True
pipeline_options.ocr_options = EasyOcrOptions(
    force_full_page_ocr=False,  # Use embedded text when available
    lang=["en", "pt", "es"]  # Add all expected languages
)
pipeline_options.do_table_structure = True  # Glossaries often use tables
pipeline_options.table_structure_options = TableStructureOptions(
    do_cell_matching=True
)

# For images/scans, increase quality
pipeline_options.images_scale = 2.0  # Higher resolution for better OCR
```

**Selective OCR (performance optimization):**

```python
def pdf_has_text_layer(file_path: str) -> bool:
    """Quick check if PDF already has text"""
    # Heuristic: try extracting first page
    from pypdfium2 import PdfDocument
    pdf = PdfDocument(file_path)
    page = pdf[0]
    text = page.get_textpage().get_text_range()
    return len(text.strip()) > 50

# Only enable OCR if needed
use_ocr = not pdf_has_text_layer("document.pdf")
pipeline_options.do_ocr = use_ocr
```

---

## Advanced Configuration

### Image Extraction & Processing

```python
from docling.datamodel.pipeline_options import PdfPipelineOptions

pipeline_options = PdfPipelineOptions()
pipeline_options.generate_picture_images = True  # Extract images from PDF
pipeline_options.images_scale = 2.0  # Scale factor for image extraction
pipeline_options.do_picture_classification = True  # Classify image types

converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
    }
)

result = converter.convert("document.pdf")
doc = result.document

# Save extracted images
image_count = 0
for item, level in doc.iterate_items():
    if hasattr(item, 'label') and item.label == 'picture':
        if hasattr(item, 'get_image'):
            image = item.get_image(doc)
            if image:
                image.save(f"figure_{image_count}.png")
                image_count += 1
```

### Vision Language Model (VLM) Pipeline

For end-to-end document understanding with VLMs:

```python
from docling.datamodel.pipeline_options_vlm_model import (
    VlmPipelineOptions,
    InlineVlmOptions,
    InferenceFramework,
    TransformersModelType,
    ResponseFormat
)
from docling.datamodel.accelerator_options import AcceleratorDevice

vlm_options = VlmPipelineOptions(
    vlm_options=InlineVlmOptions(
        repo_id="ibm-granite/granite-vision-3.2-2b",
        prompt="Convert this page to markdown. Do not miss any text.",
        response_format=ResponseFormat.MARKDOWN,
        inference_framework=InferenceFramework.TRANSFORMERS,
        transformers_model_type=TransformersModelType.AUTOMODEL_VISION2SEQ,
        supported_devices=[AcceleratorDevice.CPU, AcceleratorDevice.CUDA, AcceleratorDevice.MPS],
        scale=2.0,
        temperature=0.0
    )
)
```

### Formula Enrichment

```python
pipeline_options = PdfPipelineOptions()
pipeline_options.do_formula_enrichment = True  # Extract LaTeX from formulas
```

### Artifacts & Debugging

```python
pipeline_options = PdfPipelineOptions(
    artifacts_path="./debug_artifacts"  # Save intermediate outputs for debugging
)
```

### Chunking for RAG

```python
from docling.document_converter import DocumentConverter
from docling.chunking import HybridChunker

# Convert document
result = DocumentConverter().convert("document.pdf")
doc = result.document

# Chunk for embedding
chunker = HybridChunker(
    tokenizer="BAAI/bge-small-en-v1.5",  # Match your embedding model
    max_tokens=512,  # Chunk size
    overlap=50  # Token overlap between chunks
)

chunks = list(chunker.chunk(doc))
for chunk in chunks:
    print(f"Chunk: {chunk.text[:100]}...")
    print(f"Metadata: {chunk.meta}")
```

---

## Error Handling & Production Patterns

### Robust Batch Processing

```python
from docling.document_converter import DocumentConverter, ConversionError
from pathlib import Path
import logging
import traceback

logging.basicConfig(level=logging.INFO)

def batch_convert(input_dir: Path, output_dir: Path, max_pages: int = 200):
    """Process directory with error handling"""
    output_dir.mkdir(exist_ok=True)
    converter = DocumentConverter()

    processed = 0
    errors = 0

    for pdf_file in input_dir.glob("*.pdf"):
        logging.info(f"Processing: {pdf_file.name}")

        try:
            result = converter.convert(
                source=pdf_file,
                max_num_pages=max_pages,  # Limit for safety
                max_file_size=50 * 1024 * 1024  # 50MB limit
            )

            # Export
            doc = result.document
            output_file = output_dir / f"{pdf_file.stem}.json"
            output_file.write_text(
                json.dumps(doc.export_to_dict(), ensure_ascii=False, indent=2)
            )

            processed += 1
            logging.info(f"SUCCESS: {pdf_file.name}")

        except ConversionError as e:
            errors += 1
            logging.warning(f"CONVERSION ERROR: {pdf_file.name} - {e}")

        except Exception as e:
            errors += 1
            logging.error(f"RUNTIME ERROR: {pdf_file.name}")
            logging.debug(traceback.format_exc())

    logging.info(f"Batch complete: {processed} processed, {errors} errors")
```

### Common Pitfalls & Solutions

| Pitfall                             | Solution                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------- |
| **Out of memory on large PDFs**     | Set `max_num_pages` limit, process in batches                             |
| **Slow OCR processing**             | Use `force_full_page_ocr=False`, check for text layer first               |
| **Incorrect table structure**       | Ensure `do_cell_matching=True`, verify with `table.export_to_dataframe()` |
| **Missing text in output**          | Enable OCR, increase `images_scale` for scanned docs                      |
| **Mixed language documents**        | Specify all languages in `ocr_options.lang`                               |
| **Word salad in multi-column PDFs** | Use default Heron model (handles reading order)                           |

---

## Integration Patterns

### LangChain Integration

```python
from langchain_community.document_loaders import DoclingLoader

loader = DoclingLoader(
    file_path="document.pdf",
    export_type="markdown"  # or "json"
)
documents = loader.load()
```

### LlamaIndex Integration

```python
from llama_index.readers.docling import DoclingReader
from llama_index.core import VectorStoreIndex

reader = DoclingReader()
documents = reader.load_data(file_path="document.pdf")

# Create index
index = VectorStoreIndex.from_documents(documents)
```

### Custom RAG Pipeline

```python
from docling.document_converter import DocumentConverter
from docling.chunking import HybridChunker

# 1. Convert PDF
converter = DocumentConverter()
result = converter.convert("knowledge_base.pdf")
doc = result.document

# 2. Chunk
chunker = HybridChunker(tokenizer="BAAI/bge-small-en-v1.5")
chunks = list(chunker.chunk(doc))

# 3. Embed chunks (example with sentence-transformers)
from sentence_transformers import SentenceTransformer
model = SentenceTransformer('BAAI/bge-small-en-v1.5')

embeddings = model.encode([chunk.text for chunk in chunks])

# 4. Store in vector DB (e.g., ChromaDB, Pinecone, etc.)
```

---

## Performance Considerations

### Speed Benchmarks (from research)

- **Processing speed**: Scales linearly with document size
- **Complex tables**: ~97.9% accuracy with TableFormer
- **Layout analysis**: 28ms/page on A100 GPU (Heron model)
- **CPU-only**: Viable for production (slower but predictable)

### Optimization Tips

```python
# 1. Disable unnecessary features
pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = False  # If PDF has text layer
pipeline_options.do_picture_classification = False  # If you don't need it
pipeline_options.generate_picture_images = False  # Skip image extraction

# 2. Use appropriate accelerator
pipeline_options.accelerator_options = AcceleratorOptions(
    num_threads=4,  # Tune based on CPU cores
    device=AcceleratorDevice.CPU  # Explicit device selection
)

# 3. Batch processing with limits
converter.convert(
    source=pdf_path,
    max_num_pages=100,  # Prevent runaway processing
    max_file_size=20 * 1024 * 1024  # 20MB limit
)
```

---

## Dictionary/Glossary Extraction Workflow

**End-to-End Example for Dictionary PDFs:**

```python
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableStructureOptions
from docling.datamodel.base_models import InputFormat
from pydantic import BaseModel, Field
from typing import List
import json

# Step 1: Define schema
class DictionaryEntry(BaseModel):
    term: str
    definition: str
    page_number: int
    category: str | None = None

class Dictionary(BaseModel):
    title: str
    language: str
    entries: List[DictionaryEntry]

# Step 2: Configure Docling for dictionaries
pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = True  # In case of scanned dictionaries
pipeline_options.do_table_structure = True  # Many dictionaries use tables
pipeline_options.table_structure_options = TableStructureOptions(do_cell_matching=True)
pipeline_options.images_scale = 2.0  # Better OCR quality

converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
    }
)

# Step 3: Extract document
result = converter.convert("dictionary.pdf")
doc = result.document

# Step 4: Extract structured data
entries = []

# Option A: If dictionary uses tables
for table in doc.tables:
    df = table.export_to_dataframe(doc=doc)
    page_no = table.prov[0].page_no if table.prov else None

    # Assuming 2-column table: term | definition
    for _, row in df.iterrows():
        entries.append(DictionaryEntry(
            term=str(row.iloc[0]),
            definition=str(row.iloc[1]),
            page_number=page_no
        ))

# Option B: If dictionary uses plain text with patterns
markdown = doc.export_to_markdown()
# Apply regex or LLM-based extraction here

# Step 5: Validate and export
dictionary = Dictionary(
    title="Kriolu-English Dictionary",
    language="kriolu",
    entries=entries
)

print(dictionary.model_dump_json(indent=2))
```

---

## Version Information & Recent Changes

**Latest Stable Release:** v2.71.0 (as of February 2026)

**Key Features by Version:**

- **v2.x**: Major rewrite with modular pipelines, `PdfPipelineOptions`, format-specific configs
- **v2.71.0**: Heron layout model (23.5% accuracy boost), improved multi-column handling
- **Beta Features**: Structured information extraction, VLM integration

**Breaking Changes (v1.x → v2.x):**

- `PipelineOptions` → `PdfPipelineOptions`
- Format-specific options now configured via `format_options` dict
- Backend selection moved to `PdfFormatOption`

**Migration Example:**

```python
# v1.x (deprecated)
from docling.document_converter import DocumentConverter
from docling.datamodel.pipeline_options import PipelineOptions

pipeline_options = PipelineOptions()
pipeline_options.do_ocr = True
converter = DocumentConverter(pipeline_options=pipeline_options)

# v2.x (current)
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.pipeline_options import PdfPipelineOptions
from docling.datamodel.base_models import InputFormat

pipeline_options = PdfPipelineOptions()
pipeline_options.do_ocr = True

converter = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
    }
)
```

---

## References

### Official Resources

- **Documentation**: https://docling-project.github.io/docling/
- **GitHub**: https://github.com/docling-project/docling
- **PyPI**: https://pypi.org/project/docling/
- **Research Paper**: https://arxiv.org/html/2501.17887v1

### Key Models

- **DocLayNet**: Layout analysis dataset (80k+ pages)
- **Heron**: Current default layout model (RT-DETRv2 based)
- **TableFormer**: Table structure recognition
- **Granite-Docling-258M**: Compact VLM for document understanding

### Community & Support

- **Issues**: GitHub issue tracker
- **Integrations**: LangChain, LlamaIndex, Pathway

### Related Tools

- **Unstructured**: Alternative PDF parser (lower accuracy per benchmarks)
- **LlamaParse**: Commercial alternative
- **PyMuPDF/pdfplumber**: Traditional text extraction (no AI layout understanding)

---

## Summary & Quick Reference

**Use Docling when you need:**

- ✅ High-quality PDF extraction preserving structure
- ✅ Complex table extraction to DataFrames/JSON
- ✅ Multi-column layout handling (academic papers, dictionaries)
- ✅ OCR for scanned documents
- ✅ RAG-ready output (Markdown, chunking support)
- ✅ Open-source, production-ready solution

**Not ideal for:**

- ❌ Simple text-only PDFs (overkill - use PyPDF2/pdfplumber)
- ❌ Real-time streaming (batch-oriented)
- ❌ Very large PDFs without pagination (use `max_num_pages` limits)

**Typical Workflow:**

1. Install: `pip install docling`
2. Configure: Set OCR, table options, accelerator
3. Convert: `converter.convert("doc.pdf")`
4. Export: `.export_to_markdown()` or `.export_to_dict()`
5. Post-process: Use Pydantic + LLM for schema extraction, or direct parsing

**For dictionary/glossary extraction:**

- Enable table structure recognition
- Use OCR if scanned
- Export to JSON for structured processing
- Combine with Pydantic models + LLM for schema validation
