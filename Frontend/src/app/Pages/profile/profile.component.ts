import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import api from '../../../api'; // ✅ SAME api instance as login

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css'],
})
export class ProfileComponent implements OnInit {

  fullName: string = '';
  email: string = '';
  phone: string = '';
  editing: boolean = false;

  userId: number | null = null;

  constructor(private router: Router) {}

  async ngOnInit() {
    // 🔴 Check login
    const token = localStorage.getItem('token');
    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    // ✅ Try to get userId from localStorage (recommended)
    const uid = localStorage.getItem('user_id');
    if (uid) {
      this.userId = +uid;
      await this.fetchProfile();
      return;
    }

    // ✅ Fallback: decode JWT to get userId
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      this.userId = payload.identity || payload.sub;

      if (this.userId) {
        localStorage.setItem('user_id', String(this.userId));
        await this.fetchProfile();
        return;
      }
    } catch (e) {
      console.error('JWT decode failed', e);
    }

    // ❌ If all fails → logout
    localStorage.clear();
    this.router.navigate(['/login']);
  }

  // 🔹 Fetch profile from backend
  async fetchProfile() {
    if (!this.userId) return;

    try {
      const response = await api.get(`/profile/${this.userId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      const data = response.data;
      this.phone = data.MobileNumber;
      this.email = data.Email || '';

      // fullName is frontend-only (until DB column is added)
      const saved = JSON.parse(localStorage.getItem('userInfo') || '{}');
      this.fullName = saved.fullName || '';

      // Open edit mode if full name not filled
      this.editing = !this.fullName;

    } catch (error) {
      console.error('Failed to fetch profile:', error);
      localStorage.clear();
      this.router.navigate(['/login']);
    }
  }

  editProfile() {
    this.editing = true;
  }

  // 🔹 Save profile (backend + local)
  async saveProfile() {
    if (!this.userId) return;

    // Save fullName locally
    localStorage.setItem(
      'userInfo',
      JSON.stringify({ fullName: this.fullName })
    );

    try {
      await api.put(
        `/profile/${this.userId}`,
        {
          MobileNumber: this.phone,
          Email: this.email,
        },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );

      this.editing = false;
      alert('Profile updated successfully');

    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile');
    }
  }

  cancelEdit() {
    const saved = JSON.parse(localStorage.getItem('userInfo') || '{}');
    this.fullName = saved.fullName || '';
    this.editing = false;
  }
}
