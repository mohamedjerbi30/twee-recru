import pdfplumber
import PyPDF2
import logging
from typing import Dict, Optional
from urllib.parse import urlparse
import tempfile
import os
import httpx

logger = logging.getLogger(__name__)

class PDFParser:
    """
    PDF text extraction utility
    """
    
    @staticmethod
    def extract_text_from_pdf(pdf_path: str) -> Dict[str, any]:
        """
        Extract text from PDF file
        
        Args:
            pdf_path: Path to PDF file
            
        Returns:
            dict with 'text', 'pages', 'success', 'error'
        """
        try:
            # Try with pdfplumber first (better text extraction)
            text = PDFParser._extract_with_pdfplumber(pdf_path)
            
            if not text or len(text.strip()) < 50:
                # Fallback to PyPDF2
                logger.warning(f"pdfplumber extracted minimal text, trying PyPDF2")
                text = PDFParser._extract_with_pypdf2(pdf_path)
            
            return {
                'success': True,
                'text': text,
                'length': len(text),
                'error': None
            }
            
        except Exception as e:
            logger.error(f"PDF extraction failed: {str(e)}")
            return {
                'success': False,
                'text': '',
                'length': 0,
                'error': str(e)
            }

    @staticmethod
    def _is_remote_url(file_url: str) -> bool:
        parsed = urlparse(file_url)
        return parsed.scheme in ('http', 'https')

    @staticmethod
    def _download_pdf(file_url: str, local_path: Optional[str] = None) -> str:
        """Download PDF from a remote URL and return local file path."""
        target_path = local_path
        created_temp = False

        if not target_path:
            with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp:
                target_path = tmp.name
                created_temp = True

        try:
            with httpx.Client(timeout=30.0, follow_redirects=True) as client:
                response = client.get(file_url)
                response.raise_for_status()

            with open(target_path, 'wb') as f:
                f.write(response.content)

            logger.info(f"Downloaded CV to local temp file: {target_path}")
            return target_path
        except Exception:
            if created_temp and target_path and os.path.exists(target_path):
                os.remove(target_path)
            raise
    
    @staticmethod
    def _extract_with_pdfplumber(pdf_path: str) -> str:
        """Extract text using pdfplumber"""
        text = ""
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
        return text.strip()
    
    @staticmethod
    def _extract_with_pypdf2(pdf_path: str) -> str:
        """Extract text using PyPDF2 (fallback)"""
        text = ""
        with open(pdf_path, 'rb') as file:
            pdf_reader = PyPDF2.PdfReader(file)
            for page in pdf_reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
        return text.strip()
    
    @staticmethod
    def download_and_extract(file_url: str, local_path: str) -> Dict[str, any]:
        """
        Download PDF from URL/GridFS and extract text
        
        Args:
            file_url: URL or GridFS ID
            local_path: Path to save downloaded file
            
        Returns:
            dict with extraction results
        """
        resolved_path = local_path
        should_cleanup = False

        try:
            if PDFParser._is_remote_url(file_url):
                resolved_path = PDFParser._download_pdf(file_url, local_path)
                should_cleanup = local_path is None
            else:
                resolved_path = file_url

            return PDFParser.extract_text_from_pdf(resolved_path)
        finally:
            if should_cleanup and resolved_path and os.path.exists(resolved_path):
                os.remove(resolved_path)
