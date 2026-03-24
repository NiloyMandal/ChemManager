"use server";

import { auth } from "@/auth";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5000";

export async function updateUserProfile(name: string, bio: string, phone: string) {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile/`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.user.token}`,
      },
      body: JSON.stringify({
        name,
        bio,
        phone,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Failed to update profile");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

export async function fetchUserProfile() {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.user.token}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Failed to fetch profile");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

export async function uploadProfilePicture(imageDataUrl: string) {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile/picture`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.user.token}`,
      },
      body: JSON.stringify({
        picture: imageDataUrl,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Failed to upload picture");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

export async function deleteProfilePicture() {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile/picture`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${session.user.token}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Failed to delete picture");
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}
