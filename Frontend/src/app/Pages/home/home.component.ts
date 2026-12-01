import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import api from '../../../api';

interface Document {
expiry: string|number|Date;
name: any;
type: string;
  DocumentID: number;
  Title: string;
  DocType: string;
  ExpiryDate: string;
  status?: 'soon' | 'expired';
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {

  username = 'User';
  documents: Document[] = [];

  validCount = 0;
  expiringCount = 0;
  expiredCount = 0;
  totalCount = 0;

  userId: number | null = null;

  constructor(private router: Router) {}

  async ngOnInit(): Promise<void> {
    const token = localStorage.getItem('token');
    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    // Username from local profile (frontend-only)
    const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
    if (userInfo?.fullName) {
      this.username = userInfo.fullName;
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

    await this.loadStats();
    await this.loadDocuments();
  }

  // 🔹 Load dashboard stats
  async loadStats() {
    try {
      const response = await api.get('/stats', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      this.totalCount = response.data.total_documents;
      this.validCount = response.data.valid_documents;
      this.expiringCount = response.data.expiring_documents;
      this.expiredCount = response.data.expired_documents;

    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }

  // 🔹 Load expired & expiring documents
  async loadDocuments() {
    if (!this.userId) return;

    try {
      const response = await api.get(`/home/${this.userId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      const expiredDocs = response.data.expired_documents.map((d: any) => ({
        DocumentID: d.DocumentID,
        Title: d.Title,
        DocType: d.DocType,
        ExpiryDate: d.ExpiryDate,
        status: 'expired' as const,
      }));

      const expiringDocs = response.data.expiring_documents.map((d: any) => ({
        DocumentID: d.DocumentID,
        Title: d.Title,
        DocType: d.DocType,
        ExpiryDate: d.ExpiryDate,
        status: 'soon' as const,
      }));

      this.documents = [...expiredDocs, ...expiringDocs];

    } catch (error) {
      console.error('Failed to load documents:', error);
    }
  }

  // 🔹 Icons (same as before)
  getDocIcon(type: string) {
    switch (type) {
      case 'ID': return 'fa-id-card';
      case 'License': return 'fa-id-badge';
      case 'Passport': return 'fa-passport';
      case 'Certificate': return 'fa-file-alt';
      default: return 'fa-file';
    }
  }

  // 🔹 View document
  viewDocument(doc: Document) {
    alert(`Viewing document: ${doc.Title}`);
    // Later: navigate to document viewer
  }

  // 🔹 Delete document (backend)
  async deleteDocument(index: number) {
    const doc = this.documents[index];
    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      await api.delete(`/documents/${doc.DocumentID}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      alert('Document deleted');
      await this.loadStats();
      await this.loadDocuments();

    } catch (error) {
      console.error('Failed to delete document:', error);
      alert('Failed to delete document');
    }
  }
}
