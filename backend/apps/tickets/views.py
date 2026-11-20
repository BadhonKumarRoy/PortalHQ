# ===== FILE EXPLANATION =====
# API views for the tickets app.
# Clients can create and view their tickets; Employees manage and respond to them.

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.tickets.models import Ticket, TicketComment
from apps.tickets.serializers import TicketSerializer, TicketListSerializer, TicketCommentSerializer
from apps.accounts.permissions import IsAdmin, IsAdminOrEmployee


class TicketViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Ticket CRUD.

    Data visibility:
    - Admin: all tickets
    - Employee: tickets assigned to them OR all unassigned tickets
    - Client: only their own tickets
    """

    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'priority', 'status']

    def get_queryset(self):
        """Filter tickets based on the user's role."""
        user = self.request.user

        if user.role == 'ADMIN':
            return Ticket.objects.all().select_related('project', 'client', 'created_by', 'assigned_to')

        elif user.role == 'EMPLOYEE':
            # Employees see tickets assigned to them or all open/unassigned tickets
            from django.db.models import Q
            return Ticket.objects.filter(
                Q(assigned_to=user) | Q(assigned_to__isnull=True)
            ).select_related('project', 'client', 'created_by', 'assigned_to')

        elif user.role == 'CLIENT':
            # Clients only see their own tickets
            client = user.get_client_profile() if hasattr(user, 'get_client_profile') else getattr(user, 'client_profile', None)
            if client:
                return Ticket.objects.filter(
                    client=client
                ).select_related('project', 'client', 'created_by', 'assigned_to')

        return Ticket.objects.none()

    def get_serializer_class(self):
        """Light serializer for lists, full for single views."""
        if self.action == 'list':
            return TicketListSerializer
        return TicketSerializer

    def get_permissions(self):
        """Everyone authenticated can create tickets; Admins can delete."""
        if self.action == 'destroy':
            return [IsAuthenticated(), IsAdmin()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        """Automatically set the creator to the current user and notify relevant parties."""
        user = self.request.user
        extra = {'created_by': user}
        if user.role == 'CLIENT':
            client = user.get_client_profile() if hasattr(user, 'get_client_profile') else getattr(user, 'client_profile', None)
            if client:
                extra['client'] = client
        ticket = serializer.save(**extra)

        try:
            from apps.communication.utils import notify_user, notify_multiple_users
            from apps.accounts.models import User
            if user.role == 'CLIENT':
                if ticket.assigned_to:
                    notify_user(ticket.assigned_to, f"New Ticket #{ticket.id}", f"{user.full_name} opened ticket: '{ticket.title}'.")
                else:
                    admins = User.objects.filter(role='ADMIN', is_active=True)
                    notify_multiple_users(admins, f"New Ticket #{ticket.id}", f"{user.full_name} submitted ticket: '{ticket.title}'.")
            elif user.role in ('ADMIN', 'EMPLOYEE') and ticket.assigned_to and ticket.assigned_to != user:
                notify_user(ticket.assigned_to, f"Ticket #{ticket.id} Assigned", f"You were assigned to Ticket #{ticket.id}: '{ticket.title}'.")
        except Exception as e:
            print(f"[Ticket Notify Error] {e}")

    @action(detail=True, methods=['get', 'post'], url_path='comments')
    def comments(self, request, pk=None):
        """
        GET  /api/tickets/<id>/comments/ → list comments for this ticket
        POST /api/tickets/<id>/comments/ → post a new comment
        """
        ticket = self.get_object()
        if request.method == 'POST':
            content = request.data.get('content', '').strip()
            if not content:
                return Response({'error': 'Comment content cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            comment = TicketComment.objects.create(
                ticket=ticket,
                author=request.user,
                content=content
            )

            try:
                from apps.communication.utils import notify_user
                snippet = content[:60] + ('...' if len(content) > 60 else '')
                if request.user.role == 'CLIENT':
                    target = ticket.assigned_to or ticket.created_by
                    if target and target != request.user:
                        notify_user(target, f"New reply on Ticket #{ticket.id}", f"{request.user.full_name}: \"{snippet}\"")
                else:
                    client_user = ticket.client.user_account if (ticket.client and ticket.client.user_account) else ticket.created_by
                    if client_user and client_user != request.user:
                        notify_user(client_user, f"New reply on Ticket #{ticket.id}", f"{request.user.full_name} from support: \"{snippet}\"")
            except Exception as e:
                print(f"[Comment Notify Error] {e}")

            serializer = TicketCommentSerializer(comment)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        comments = ticket.comments.all().select_related('author').order_by('created_at')
        serializer = TicketCommentSerializer(comments, many=True)
        return Response(serializer.data)


class TicketCommentViewSet(viewsets.ModelViewSet):
    """
    ViewSet for TicketComment CRUD.
    Both employees and clients can post comments on accessible tickets.
    """

    permission_classes = [IsAuthenticated]
    serializer_class = TicketCommentSerializer

    def get_queryset(self):
        """Return comments that the user has access to (via their ticket access)."""
        user = self.request.user

        if user.role == 'ADMIN':
            return TicketComment.objects.all().select_related('ticket', 'author')

        elif user.role == 'EMPLOYEE':
            from django.db.models import Q
            return TicketComment.objects.filter(
                Q(ticket__assigned_to=user) | Q(ticket__assigned_to__isnull=True)
            ).select_related('ticket', 'author')

        elif user.role == 'CLIENT':
            client = user.get_client_profile() if hasattr(user, 'get_client_profile') else getattr(user, 'client_profile', None)
            if client:
                return TicketComment.objects.filter(
                    ticket__client=client
                ).select_related('ticket', 'author')

        return TicketComment.objects.none()

    def get_permissions(self):
        """Only admins can delete comments."""
        if self.action == 'destroy':
            return [IsAuthenticated(), IsAdmin()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        """Automatically set the comment author to the current user."""
        serializer.save(author=self.request.user)
