import React, { useState, useEffect, useRef } from 'react';
import Logo from './Logo';

export default function Navbar({ activePage, setActivePage, setSelectedReportTab, authenticatedUser, handleSignOut, setAuthViewMode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reportsDropdownOpen, setReportsDropdownOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const mobileProfileDropdownRef = useRef(null);
  const desktopProfileDropdownRef = useRef(null);
  const reportsDropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      const isMobileProfileClick = mobileProfileDropdownRef.current && mobileProfileDropdownRef.current.contains(event.target);
      const isDesktopProfileClick = desktopProfileDropdownRef.current && desktopProfileDropdownRef.current.contains(event.target);
      if (!isMobileProfileClick && !isDesktopProfileClick) {
        setProfileDropdownOpen(false);
      }

      if (reportsDropdownRef.current && !reportsDropdownRef.current.contains(event.target)) {
        setReportsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const isCitizen = Boolean(
    authenticatedUser &&
    authenticatedUser.portal !== 'admin' &&
    authenticatedUser.portal !== 'department' &&
    !(authenticatedUser.role || '').toLowerCase().includes('admin') &&
    !(authenticatedUser.role || '').toLowerCase().includes('officer') &&
    !(authenticatedUser.role || '').toLowerCase().includes('worker') &&
    !(authenticatedUser.role || '').toLowerCase().includes('field')
  );

  const menuItems = [
    { name: 'Home', icon: 'bi-house-door-fill' },
    { name: 'Complaint', icon: 'bi-pencil-square' },
    ...(isCitizen ? [{ name: 'My Complaints', icon: 'bi-file-earmark-text-fill', page: 'Complaints' }] : []),
    { name: 'Track Complaint', icon: 'bi-geo-alt-fill' },
    { name: 'Reports', icon: 'bi-bar-chart-line-fill' },
    { name: 'Helpdesk', icon: 'bi-headset' },
    { name: 'Emergency', icon: 'bi-lightning-charge-fill', isEmergency: true }
  ];

  const getRoleBadge = () => {
    if (!authenticatedUser) return { label: 'Guest', style: { backgroundColor: '#f1f5f9', color: '#64748b', borderColor: '#cbd5e1' } };
    const portal = authenticatedUser.portal;
    const roleLower = authenticatedUser.role?.toLowerCase() || '';
    
    if (portal === 'admin' || roleLower.includes('super') || roleLower.includes('system')) {
      return { label: 'Admin', style: { backgroundColor: '#fef2f2', color: '#dc2626', borderColor: '#fca5a5' } };
    } else if (portal === 'department') {
      if (roleLower.includes('worker') || roleLower.includes('field')) {
        return { label: 'Worker', style: { backgroundColor: '#eff6ff', color: '#2563eb', borderColor: '#93c5fd' } };
      } else {
        return { label: 'Officer', style: { backgroundColor: '#fffbeb', color: '#d97706', borderColor: '#fcd34d' } };
      }
    }
    return { label: 'Citizen', style: { backgroundColor: '#f0fdf4', color: '#16a34a', borderColor: '#86efac' } };
  };

  const getDropdownOptions = () => {
    if (!authenticatedUser) return [];
    const portal = authenticatedUser.portal;
    const roleLower = authenticatedUser.role?.toLowerCase() || '';
    
    if (portal === 'admin' || roleLower.includes('super') || roleLower.includes('system')) {
      return [
        { label: 'My Profile', icon: 'bi-person-circle', page: 'Profile' },
        { label: 'Admin Dashboard', icon: 'bi-grid-1x2-fill', page: 'Dashboards' },
        { label: 'Analytics', icon: 'bi-bar-chart-fill', page: 'Reports' },
        { label: 'User Management', icon: 'bi-people-fill', page: 'Users' },
        { label: 'Reports', icon: 'bi-file-earmark-spreadsheet-fill', page: 'Reports' },
        { label: 'Settings', icon: 'bi-gear-fill', page: 'Settings' }
      ];
    } else if (portal === 'department') {
      if (roleLower.includes('worker') || roleLower.includes('field')) {
        return [
          { label: 'My Profile', icon: 'bi-person-circle', page: 'Profile' },
          { label: 'Worker Dashboard', icon: 'bi-grid-1x2-fill', page: 'Dashboards' },
          { label: 'Assigned Tasks', icon: 'bi-card-checklist', page: 'Complaints' },
          { label: 'Notifications', icon: 'bi-bell-fill', page: 'Notifications' }
        ];
      } else {
        return [
          { label: 'My Profile', icon: 'bi-person-circle', page: 'Profile' },
          { label: 'Department Dashboard', icon: 'bi-grid-1x2-fill', page: 'Dashboards' },
          { label: 'Assigned Complaints', icon: 'bi-clipboard-check-fill', page: 'Complaints' },
          { label: 'Reports', icon: 'bi-file-earmark-bar-graph-fill', page: 'Reports' },
          { label: 'Notifications', icon: 'bi-bell-fill', page: 'Notifications' }
        ];
      }
    } else {
      return [
        { label: 'My Profile', icon: 'bi-person-circle', page: 'Profile' },
        { label: 'Dashboard', icon: 'bi-grid-1x2-fill', page: 'Dashboards' },
        { label: 'My Complaints', icon: 'bi-file-earmark-text-fill', page: 'Complaints' },
        { label: 'Notifications', icon: 'bi-bell-fill', page: 'Notifications' }
      ];
    }
  };

  const reportDropdownItems = [
    { id: 'complaint_summary', label: 'Complaint Summary Reports', icon: 'bi-pie-chart-fill', color: 'text-success' },
    { id: 'sla_delay', label: 'SLA Delay Reports', icon: 'bi-clock-fill', color: 'text-danger' },
    { id: 'ward_performance', label: 'Ward Performance Reports', icon: 'bi-building-fill', color: 'text-primary' },
    { id: 'dept_performance', label: 'Department Performance Reports', icon: 'bi-grid-fill', color: 'text-warning' },
    { id: 'worker_performance', label: 'Worker Performance Reports', icon: 'bi-people-fill', color: 'text-info' },
    { id: 'reopened_complaint', label: 'Reopened Complaint Reports', icon: 'bi-arrow-repeat', color: 'text-secondary' },
    { id: 'escalation', label: 'Escalation Reports', icon: 'bi-exclamation-triangle-fill', color: 'text-danger' },
    { id: 'emergency_issue', label: 'Emergency Issue Reports', icon: 'bi-lightning-charge-fill', color: 'text-warning' },
    { id: 'public_feedback', label: 'Public Feedback Reports', icon: 'bi-chat-heart-fill', color: 'text-success' },
    { id: 'audit_logs', label: 'Audit & Action Logs', icon: 'bi-journal-code', color: 'text-dark' },
    { id: 'export_reports', label: 'Export Reports', icon: 'bi-cloud-arrow-down-fill', color: 'text-primary' }
  ];

  return (
    <header className="fixed-top animate-fade-in shadow-sm">
      {/* Sticky Main Navbar */}
      <nav className="navbar navbar-expand-lg rc-navbar py-2 py-lg-3">
        <div className="container px-2 px-sm-3">
          {/* Logo */}
          <a
            className="navbar-brand d-flex align-items-center me-auto me-lg-4"
            href="#home"
            style={{ cursor: 'pointer' }}
            onClick={(e) => {
              e.preventDefault();
              setActivePage('Home');
              setMobileMenuOpen(false);
              setProfileDropdownOpen(false);
            }}
          >
            <Logo width={40} height={40} showText={true} />
          </a>

          {/* Header Mobile Action Bar (Avatar + Toggler) */}
          <div className="d-flex align-items-center gap-2 d-lg-none ms-auto">
            {authenticatedUser && (
              <div ref={mobileProfileDropdownRef} className="position-relative d-inline-block">
                <button
                  className="btn p-0 rounded-circle border-0 d-flex align-items-center justify-content-center transition-all"
                  style={{ 
                    width: '38px', 
                    height: '38px', 
                    overflow: 'hidden', 
                    outline: 'none',
                    boxShadow: profileDropdownOpen ? '0 0 0 3px rgba(16, 185, 129, 0.3)' : 'none'
                  }}
                  onClick={() => {
                    setProfileDropdownOpen(!profileDropdownOpen);
                  }}
                  aria-label="User profile menu"
                >
                  {authenticatedUser.photoURL ? (
                    <img 
                      src={authenticatedUser.photoURL} 
                      alt={authenticatedUser.displayName || authenticatedUser.name} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div 
                      className="w-100 h-100 d-flex align-items-center justify-content-center fw-bold text-white shadow-sm" 
                      style={{ 
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                        fontSize: '1rem',
                        borderRadius: '50%'
                      }}
                    >
                      {(authenticatedUser.displayName || authenticatedUser.name || 'U')[0]?.toUpperCase()}
                    </div>
                  )}
                </button>

                {/* Mobile Header Profile Dropdown */}
                {profileDropdownOpen && (
                  <div 
                    className="position-absolute bg-white rounded-4 shadow-lg p-3 border animate-fade-in text-center d-flex flex-column gap-2 animate-scale-up" 
                    style={{ 
                      width: '280px', 
                      maxWidth: 'calc(100vw - 24px)',
                      top: 'calc(100% + 8px)', 
                      right: '0', 
                      zIndex: 1055, 
                      boxShadow: '0 15px 35px rgba(0,0,0,0.18)',
                      border: '1px solid rgba(0,0,0,0.08)',
                      borderRadius: '16px',
                      maxHeight: 'calc(100vh - 90px)',
                      overflowY: 'auto'
                    }}
                  >
                    <div className="d-flex flex-column align-items-center border-bottom pb-2.5 mb-1.5">
                      {authenticatedUser.photoURL ? (
                        <img 
                          src={authenticatedUser.photoURL} 
                          alt={authenticatedUser.displayName || authenticatedUser.name} 
                          className="rounded-circle shadow-sm mb-2"
                          style={{ width: '56px', height: '56px', objectFit: 'cover', border: '3px solid #10b981' }}
                        />
                      ) : (
                        <div 
                          className="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold shadow-sm mb-2" 
                          style={{ 
                            width: '56px', 
                            height: '56px', 
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                            fontSize: '1.4rem' 
                          }}
                        >
                          {(authenticatedUser.displayName || authenticatedUser.name || 'U')[0]?.toUpperCase()}
                        </div>
                      )}
                      
                      <strong className="text-secondary d-block fs-6 mb-0.5 text-truncate w-100" style={{ maxWidth: '240px' }}>
                        {authenticatedUser.displayName || authenticatedUser.name}
                      </strong>
                      <span className="text-muted d-block small text-truncate mb-2" style={{ fontSize: '0.74rem', maxWidth: '240px' }}>
                        {authenticatedUser.email}
                      </span>

                      <span 
                        className="badge rounded-pill fw-bold px-3 py-1.5 border" 
                        style={{ 
                          fontSize: '0.68rem',
                          letterSpacing: '0.03em',
                          boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
                          backgroundColor: getRoleBadge().style.backgroundColor,
                          color: getRoleBadge().style.color,
                          borderColor: getRoleBadge().style.borderColor
                        }}
                      >
                        {getRoleBadge().label}
                      </span>
                    </div>

                    <div className="d-flex flex-column gap-1 text-start">
                      {getDropdownOptions().map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setActivePage(opt.page);
                            setProfileDropdownOpen(false);
                            setMobileMenuOpen(false);
                          }}
                          className="btn btn-sm text-start hover-light px-3 py-2.5 rounded-3 d-flex align-items-center gap-2.5 border-0 bg-transparent text-secondary transition-all w-100 shadow-none"
                          style={{ fontSize: '0.82rem', fontWeight: 550, minHeight: '44px' }}
                        >
                          <i className={`bi ${opt.icon} text-success fs-6`}></i>
                          <span>{opt.label}</span>
                        </button>
                      ))}

                      <hr className="my-1 opacity-10" />

                      <button
                        onClick={() => {
                          if (handleSignOut) handleSignOut();
                          setProfileDropdownOpen(false);
                          setMobileMenuOpen(false);
                        }}
                        className="btn btn-sm text-start hover-light px-3 py-2.5 rounded-3 d-flex align-items-center gap-2.5 border-0 bg-transparent text-danger transition-all w-100 shadow-none"
                        style={{ fontSize: '0.85rem', fontWeight: 600, minHeight: '44px' }}
                      >
                        <i className="bi bi-box-arrow-right text-danger fs-5 me-1"></i>
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Toggler Button */}
            <button
              className="navbar-toggler border-0 shadow-none p-1"
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-controls="navbarNav"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation"
            >
              <span className="navbar-toggler-icon"></span>
            </button>
          </div>

          {/* Menu Items encapsulated in single circular border pill container */}
          <div className={`collapse navbar-collapse ${mobileMenuOpen ? 'show' : ''}`} id="navbarNav">
            <div className="mx-auto my-2 my-lg-0 px-lg-2">
              <div className="rc-nav-pill-wrapper d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center flex-nowrap p-1.5 p-lg-1 bg-white bg-opacity-90 rounded-4 rounded-lg-pill border border-light-subtle shadow-sm">
                <ul className="navbar-nav d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center flex-nowrap m-0 p-0 gap-1 gap-lg-1 w-100 list-unstyled">
                  {menuItems.map((item) => {
                    const itemName = typeof item === 'string' ? item : item.name;
                    const targetPage = typeof item === 'object' && item.page ? item.page : itemName;
                    const itemIcon = typeof item === 'string' ? null : item.icon;
                    const isEmergency = item.isEmergency;
                    const isActive = activePage === targetPage;

                    if (itemName === 'Reports') {
                      return (
                        <li
                          ref={reportsDropdownRef}
                          className="nav-item position-relative"
                          key={itemName}
                          onMouseEnter={() => window.innerWidth >= 992 && setReportsDropdownOpen(true)}
                          onMouseLeave={() => window.innerWidth >= 992 && setReportsDropdownOpen(false)}
                        >
                          <a
                            className={`nav-link rc-nav-pill-link d-flex align-items-center justify-content-center justify-content-lg-start gap-1.5 dropdown-toggle ${isActive ? 'active' : ''}`}
                            href="#reports"
                            style={{ cursor: 'pointer' }}
                            onClick={(e) => {
                              e.preventDefault();
                              setReportsDropdownOpen(!reportsDropdownOpen);
                            }}
                          >
                            {itemIcon && <i className={`bi ${itemIcon} rc-pill-icon`}></i>}
                            <span>Reports</span>
                          </a>

                          {/* Reports Dropdown Box */}
                          {reportsDropdownOpen && (
                            <div
                              className="position-absolute bg-white rounded-4 shadow-lg p-2 border animate-fade-in text-start d-flex flex-column gap-1"
                              style={{
                                width: window.innerWidth < 992 ? '100%' : '260px',
                                maxWidth: 'calc(100vw - 32px)',
                                top: 'calc(100% + 8px)',
                                left: window.innerWidth < 992 ? '0' : '50%',
                                transform: window.innerWidth < 992 ? 'none' : 'translateX(-50%)',
                                zIndex: 1050,
                                maxHeight: '340px',
                                overflowY: 'auto',
                                boxShadow: '0 12px 30px rgba(0,0,0,0.12)'
                              }}
                            >
                              <span className="text-muted text-uppercase fw-extrabold d-block mb-1.5 px-2.5 pt-1.5" style={{ fontSize: '0.62rem', letterSpacing: '0.05em' }}>
                                Municipal Ledgers
                              </span>
                              {reportDropdownItems.map((subItem) => (
                                <button
                                  key={subItem.id}
                                  onClick={() => {
                                    setSelectedReportTab(subItem.id);
                                    setActivePage('Reports');
                                    setReportsDropdownOpen(false);
                                    setMobileMenuOpen(false);
                                  }}
                                  className="btn btn-sm text-start hover-light px-2.5 py-2 rounded-2 d-flex align-items-center gap-2 border-0 bg-transparent text-secondary w-100 shadow-none"
                                  style={{ fontSize: '0.8rem', minHeight: '40px' }}
                                >
                                  <i className={`bi ${subItem.icon} ${subItem.color} fs-6`}></i>
                                  <span>{subItem.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    }

                    return (
                      <li className="nav-item" key={itemName}>
                        <a
                          className={`nav-link rc-nav-pill-link d-flex align-items-center justify-content-center justify-content-lg-start gap-1.5 ${isActive ? 'active' : ''} ${isEmergency && !isActive ? 'rc-emergency-pill' : ''}`}
                          href={`#${itemName.toLowerCase().replace(/\s+/g, '-')}`}
                          style={{ cursor: 'pointer' }}
                          onClick={(e) => {
                            e.preventDefault();
                            setActivePage(targetPage);
                            setMobileMenuOpen(false);
                            setProfileDropdownOpen(false);
                          }}
                        >
                          {itemIcon && <i className={`bi ${itemIcon} rc-pill-icon`}></i>}
                          <span>{itemName}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {/* Desktop CTA & Profile Button */}
            <div className="d-flex flex-wrap justify-content-center align-items-center gap-2 mt-3 mt-lg-0">
              {authenticatedUser ? (
                <div 
                  ref={desktopProfileDropdownRef}
                  className="d-inline-block position-relative"
                >
                  <button
                    className="btn p-0 rounded-circle border-0 d-flex align-items-center justify-content-center transition-all"
                    style={{ 
                      width: '42px', 
                      height: '42px', 
                      overflow: 'hidden', 
                      outline: 'none',
                      boxShadow: profileDropdownOpen ? '0 0 0 3px rgba(16, 185, 129, 0.3)' : 'none'
                    }}
                    onClick={() => {
                      setProfileDropdownOpen(!profileDropdownOpen);
                    }}
                    aria-label="User menu"
                  >
                    {authenticatedUser.photoURL ? (
                      <img 
                        src={authenticatedUser.photoURL} 
                        alt={authenticatedUser.displayName || authenticatedUser.name} 
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div 
                        className="w-100 h-100 d-flex align-items-center justify-content-center fw-bold text-white shadow-sm" 
                        style={{ 
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                          fontSize: '1.15rem',
                          borderRadius: '50%'
                        }}
                      >
                        {(authenticatedUser.displayName || authenticatedUser.name || 'U')[0]?.toUpperCase()}
                      </div>
                    )}
                  </button>

                  {/* Desktop Dropdown Box */}
                  {profileDropdownOpen && (
                    <div 
                      className="position-absolute bg-white rounded-4 shadow-lg p-3 border animate-fade-in text-center d-flex flex-column gap-2 animate-scale-up" 
                      style={{ 
                        width: '280px', 
                        maxWidth: 'calc(100vw - 24px)',
                        top: 'calc(100% + 8px)', 
                        right: '0', 
                        zIndex: 1055, 
                        boxShadow: '0 15px 35px rgba(0,0,0,0.18)',
                        border: '1px solid rgba(0,0,0,0.08)',
                        borderRadius: '16px',
                        maxHeight: 'calc(100vh - 90px)',
                        overflowY: 'auto'
                      }}
                    >
                      <div className="d-flex flex-column align-items-center border-bottom pb-3 mb-2">
                        {authenticatedUser.photoURL ? (
                          <img 
                            src={authenticatedUser.photoURL} 
                            alt={authenticatedUser.displayName || authenticatedUser.name} 
                            className="rounded-circle shadow-sm mb-2"
                            style={{ width: '64px', height: '64px', objectFit: 'cover', border: '3px solid #10b981' }}
                          />
                        ) : (
                          <div 
                            className="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold shadow-sm mb-2" 
                            style={{ 
                              width: '64px', 
                              height: '64px', 
                              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                              fontSize: '1.6rem' 
                            }}
                          >
                            {(authenticatedUser.displayName || authenticatedUser.name || 'U')[0]?.toUpperCase()}
                          </div>
                        )}
                        
                        <strong className="text-secondary d-block fs-6 mb-0.5 text-truncate w-100" style={{ maxWidth: '240px' }}>
                          {authenticatedUser.displayName || authenticatedUser.name}
                        </strong>
                        <span className="text-muted d-block small text-truncate mb-2.5" style={{ fontSize: '0.74rem', maxWidth: '240px' }}>
                          {authenticatedUser.email}
                        </span>

                        <span 
                          className="badge rounded-pill fw-bold px-3 py-1.5 border" 
                          style={{ 
                            fontSize: '0.68rem',
                            letterSpacing: '0.03em',
                            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
                            backgroundColor: getRoleBadge().style.backgroundColor,
                            color: getRoleBadge().style.color,
                            borderColor: getRoleBadge().style.borderColor
                          }}
                        >
                          {getRoleBadge().label}
                        </span>
                      </div>

                      <div className="d-flex flex-column gap-1.5 text-start">
                        {getDropdownOptions().map((opt, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setActivePage(opt.page);
                              setProfileDropdownOpen(false);
                              setMobileMenuOpen(false);
                            }}
                            className="btn btn-sm text-start hover-light px-3 py-2.5 rounded-3 d-flex align-items-center gap-2.5 border-0 bg-transparent text-secondary transition-all w-100 shadow-none"
                            style={{ fontSize: '0.8rem', fontWeight: 550, minHeight: '40px' }}
                          >
                            <i className={`bi ${opt.icon} text-success fs-6`}></i>
                            <span>{opt.label}</span>
                          </button>
                        ))}

                        <hr className="my-1.5 opacity-10" />

                        <button
                          onClick={() => {
                            if (handleSignOut) handleSignOut();
                            setProfileDropdownOpen(false);
                            setMobileMenuOpen(false);
                          }}
                          className="btn btn-sm text-start hover-light px-3 py-2.5 rounded-3 d-flex align-items-center gap-2.5 border-0 bg-transparent text-danger transition-all w-100 shadow-none"
                          style={{ fontSize: '0.82rem', fontWeight: 600, minHeight: '40px' }}
                        >
                          <i className="bi bi-box-arrow-right text-danger fs-6 me-1"></i>
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  className={`btn btn-sm btn-success rounded-pill px-3.5 py-1.5 fw-semibold text-white ${activePage === 'Login/Register' ? 'active' : ''}`}
                  onClick={() => {
                    if (setAuthViewMode) setAuthViewMode('login');
                    setActivePage('Login/Register');
                    setMobileMenuOpen(false);
                    setProfileDropdownOpen(false);
                  }}
                >
                  <i className="bi bi-box-arrow-in-right me-1"></i> Login
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>

  );
}
