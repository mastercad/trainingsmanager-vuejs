<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\FileUploader;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;

use function base64_decode;

#[AsController]
final class UploadImageDeleteController extends AbstractController
{
    public function __invoke(Request $request, FileUploader $fileUploader, string $fileName): Response
    {
        $decoded = base64_decode($fileName, true);
        if ($decoded === false) {
            return $this->json(['success' => false], 400);
        }

        return $this->json(
            [
                'success' => $fileUploader->delete(
                    $decoded,
                    $this->getUser()->getUserIdentifier()
                )
            ]
        );
    }
}
