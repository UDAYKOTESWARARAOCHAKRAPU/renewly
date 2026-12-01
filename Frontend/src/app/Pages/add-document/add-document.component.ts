import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DateFormatPipe } from '../../pipes/date-format.pipe';
import { Router } from '@angular/router';
import api from '../../../api';

/* ---------------- UI MODEL ---------------- */
interface Document {
  DocumentID?: number;

  // Used in HTML
  name: string;
  type: string;
  expiry: string;
  fileData?: string; // optional → causes the error if not handled

  // Backend reference (optional)
  Title?: string;
  DocType?: string;
  ExpiryDate?: string;
  FilePath?: string;
}

@Component({
  selector: 'app-add-document',
  standalone: true,
  imports: [CommonModule, DateFormatPipe],
  templateUrl: './add-document.component.html',
  styleUrls: ['./add-document.component.css'],
})
export class AddDocumentComponent implements OnInit {

  isModalOpen = false;
  isViewModalOpen = false;

  documents: Document[] = [];
  viewImageData: string | null = null;

  userId: number | null = null;

  constructor(private router: Router) {}

  /* ---------------- INIT ---------------- */
  async ngOnInit(): Promise<void> {
    const token = localStorage.getItem('token');
    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    // Get userId
    const uid = localStorage.getItem('user_id');
    if (uid) {
      this.userId = +uid;
    } else {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        this.userId = payload.identity || payload.sub;
        if (this.userId) {
          localStorage.setItem('user_id', String(this.userId));
        }
      } catch (e) {
        console.error('JWT decode failed', e);
        localStorage.clear();
        this.router.navigate(['/login']);
        return;
      }
    }

    if (!this.userId) {
      localStorage.clear();
      this.router.navigate(['/login']);
      return;
    }

    await this.loadDocuments();
  }

  /* ---------------- LOAD DOCUMENTS ---------------- */
  async loadDocuments(): Promise<void> {
    if (!this.userId) return;

    try {
      const response = await api.get(`/home/${this.userId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      const expired = response.data.expired_documents || [];
      const expiring = response.data.expiring_documents || [];

      this.documents = [...expired, ...expiring].map((d: any) => ({
        DocumentID: d.DocumentID,
        name: d.Title,
        type: d.DocType,
        expiry: d.ExpiryDate,
        fileData: d.FilePath || '', // 🔥 ENSURE STRING
      }));

    } catch (error) {
      console.error('Failed to load documents:', error);
    }
  }

  /* ---------------- MODALS ---------------- */
  openModal(): void {
    this.isModalOpen = true;
    document.body.style.overflow = 'hidden';
  }

  closeModal(): void {
    this.isModalOpen = false;
    document.body.style.overflow = 'auto';
  }

  // 🔥 FIXED SIGNATURE
  openViewModal(fileData?: string): void {
    if (!fileData) {
      alert('No preview available for this document');
      return;
    }

    this.viewImageData = fileData;
    this.isViewModalOpen = true;
    document.body.style.overflow = 'hidden';
  }

  closeViewModal(): void {
    this.isViewModalOpen = false;
    this.viewImageData = null;
    document.body.style.overflow = 'auto';
  }

  /* ---------------- ADD DOCUMENT ---------------- */
  async addDocument(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.userId) return;

    const form = event.target as HTMLFormElement;
    const docName = (form.querySelector('#docName') as HTMLInputElement).value;
    const docType = (form.querySelector('#docType') as HTMLSelectElement).value;
    const expiry = (form.querySelector('#expiry') as HTMLInputElement).value;
    const fileInput = form.querySelector('#docFile') as HTMLInputElement;
    const file = fileInput.files?.[0];

    if (!file) {
      alert('Please upload a file');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const fileData = reader.result as string;

      try {
        await api.post(
          '/documents',
          {
            UserID: this.userId,
            Title: docName,
            DocType: docType,
            ExpiryDate: expiry,
            Notes: '',
            FilePath: fileData,
          },
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          }
        );

        alert('Document added successfully');
        this.closeModal();
        form.reset();
        await this.loadDocuments();

      } catch (error) {
        console.error('Failed to add document:', error);
        alert('Failed to add document');
      }
    };

    reader.readAsDataURL(file);
  }

  /* ---------------- DELETE DOCUMENT ---------------- */
  async deleteDocument(index: number): Promise<void> {
    const doc = this.documents[index];
    if (!doc.DocumentID) return;

    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      await api.delete(`/documents/${doc.DocumentID}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      alert('Document deleted');
      await this.loadDocuments();

    } catch (error) {
      console.error('Failed to delete document:', error);
      alert('Failed to delete document');
    }
  }

  /* ---------------- ICONS ---------------- */
  getIconClass(type: string): string {
    switch (type) {
      case 'ID': return 'id-card';
      case 'License': return 'id-badge';
      case 'Passport': return 'passport';
      default: return 'file-alt';
    }
  }
}