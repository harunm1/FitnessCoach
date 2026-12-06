# src/components/photos

The progress and form photo screens.

- `PhotoUploadForm.tsx`: choosing a photo, its kind (progress or form) and, for a form photo, the exercise it shows.
- `CameraCapture.tsx`: taking the photo with the device camera.
- `DeletePhotoButton.tsx`: deleting a photo. Its label names the photo's date.
- `UserBadge.tsx`: the signed-in user's name with their profile photo, or a person icon.

`CameraCapture.test.tsx`, `PhotoUploadForm.interaction.test.tsx`, `UserBadge.test.tsx` and `photos.test.tsx` are the tests. The logic is in `src/lib/photos/`.
