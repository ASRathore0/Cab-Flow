<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Setting;
use Barryvdh\DomPDF\Facade\Pdf;
use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRMarkupSVG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

class TicketPdfService
{
    public function generateQrDataUri(Booking $booking): string
    {
        $payload = json_encode([
            'pnr' => $booking->pnr,
            'token' => $booking->qr_token,
            'schedule_id' => $booking->schedule_id,
        ]);

        $options = new QROptions([
            'outputInterface' => QRMarkupSVG::class,
            'eccLevel' => EccLevel::M,
            'scale' => 4,
            'addQuietzone' => true,
        ]);

        $svg = (new QRCode($options))->render($payload);
        if (str_starts_with($svg, 'data:')) {
            return $svg;
        }
        return 'data:image/svg+xml;base64,' . base64_encode($svg);
    }

    public function renderPdf(Booking $booking)
    {
        $booking->loadMissing([
            'schedule.route',
            'schedule.vehicle',
            'schedule.driver',
            'passengers',
            'seats',
        ]);

        $qrUri = $this->generateQrDataUri($booking);
        $supportPhone = Setting::getValue('support_phone', '9006066877');
        $companyName = Setting::getValue('company_name', 'Sunny Taxi Services');

        return Pdf::loadView('tickets.booking', [
            'booking' => $booking,
            'qrUri' => $qrUri,
            'supportPhone' => $supportPhone,
            'companyName' => $companyName,
        ])->setPaper('a4', 'portrait');
    }
}
