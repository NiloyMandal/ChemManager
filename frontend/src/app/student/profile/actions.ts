"use server";

import { auth } from "@/auth";

export async function updateUserProfile(
  name: string,
  bio: string
) {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch("http://127.0.0.1:5000/api/profile/", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.user.token}`,
      },
      body: JSON.stringify({
        name,
        bio,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Failed to update profile");
    }

    return await response.json();
  } catch (error) {
    console.error("Profile update error:", error);
    throw error;
  }
}

export async function fetchUserProfile() {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch("http://127.0.0.1:5000/api/profile/", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${session.user.token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch profile");
    }

    return await response.json();
  } catch (error) {
    console.error("Profile fetch error:", error);
    throw error;
  }
}

export async function uploadProfilePicture(imageDataUrl: string) {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch("http://127.0.0.1:5000/api/profile/picture", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.user.token}`,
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
    console.error("Picture upload error:", error);
    throw error;
  }
}

export async function deleteProfilePicture() {
  const session = await auth();

  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const response = await fetch("http://127.0.0.1:5000/api/profile/picture", {
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${session.user.token}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Failed to delete picture");
    }

    return await response.json();
  } catch (error) {
    console.error("Picture delete error:", error);
    throw error;
  }
}
